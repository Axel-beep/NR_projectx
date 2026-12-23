// POST /api/admin/sponsors  (sponsor forms on /admin, Feature 8)
//   action=save   -> add a sponsor, or edit it when "id" is sent
//   action=delete -> delete the sponsor and its image
import { createAdminClient } from "@/lib/supabase/admin";
import { UUID } from "@/lib/reports";
import { backToAdmin, isAdmin } from "@/lib/adminSession";
import { PLACEMENTS } from "@/lib/sponsors";

const MAX_BYTES = 500 * 1024;
const EXTENSIONS: Record<string, string> = { "image/webp": "webp", "image/jpeg": "jpg", "image/png": "png" };
const DATE = /^\d{4}-\d{2}-\d{2}$/;

export async function POST(request: Request) {
  if (!(await isAdmin())) return backToAdmin("?error=session");

  const form = await request.formData().catch(() => new FormData());
  const text = (name: string) => String(form.get(name) ?? "").trim();
  const id = text("id");
  if (id && !UUID.test(id)) return backToAdmin("?error=action");

  const admin = createAdminClient();
  const bucket = admin.storage.from("sponsors");

  // The current row, when editing or deleting (its image may have to go).
  let oldFile: string | undefined;
  if (id) {
    const { data, error } = await admin.from("sponsors").select("image_url").eq("id", id).maybeSingle();
    if (error || !data) return fail(error ?? "sponsor not found");
    oldFile = data.image_url.split("/").pop();
  }

  if (text("action") === "delete" && id) {
    const { error } = await admin.from("sponsors").delete().eq("id", id);
    if (error) return fail(error);
    await removeFile(oldFile);
    return backToAdmin();
  }
  if (text("action") !== "save") return backToAdmin("?error=action");

  const [name, link, placement, from, to] = ["name", "link_url", "placement", "active_from", "active_to"].map(text);
  const weight = Number(text("weight"));
  if (
    !name || !Object.hasOwn(PLACEMENTS, placement) ||
    !Number.isInteger(weight) || weight < 1 || weight > 100 ||
    (link && !/^https?:\/\//i.test(link)) || // never allow javascript: links
    !DATE.test(from) || (to && (!DATE.test(to) || to < from))
  ) {
    return backToAdmin("?error=sponsor");
  }

  // An empty file field arrives as a file of 0 bytes. The image is optional when editing.
  const image = form.get("image");
  const file = image instanceof File && image.size > 0 ? image : null;
  if (file ? !EXTENSIONS[file.type] || file.size > MAX_BYTES : !id) return backToAdmin("?error=image");

  const row: Record<string, unknown> = {
    name,
    link_url: link || null,
    placement,
    weight,
    // Whole days in Croatian time; Postgres understands the time zone name.
    active_from: `${from} 00:00:00 Europe/Zagreb`,
    active_to: to ? `${to} 23:59:59 Europe/Zagreb` : null,
  };

  let newFile: string | undefined;
  if (file) {
    newFile = `${crypto.randomUUID()}.${EXTENSIONS[file.type]}`;
    // Names are never reused, so browsers may cache the image for a year (saves bandwidth).
    const { error } = await bucket.upload(newFile, file, { contentType: file.type, cacheControl: "31536000" });
    if (error) return fail(error);
    row.image_url = bucket.getPublicUrl(newFile).data.publicUrl;
  }

  const { error } = id
    ? await admin.from("sponsors").update(row).eq("id", id)
    : await admin.from("sponsors").insert(row);
  if (error) {
    await removeFile(newFile); // don't leave an unused image behind
    return fail(error);
  }
  if (newFile) await removeFile(oldFile);
  return backToAdmin();

  // A leftover file is harmless, so only log it.
  async function removeFile(path?: string) {
    if (!path) return;
    const { error } = await bucket.remove([path]);
    if (error) console.error("Sponsor image not removed:", error);
  }
}

function fail(error: unknown) {
  console.error("Sponsor action failed:", error);
  return backToAdmin("?error=action");
}
