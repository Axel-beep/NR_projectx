// POST /api/reports { canteenId, photoPath, thumbPath, status }
// Called after both files are uploaded. Checks the files really exist and
// are small images, then saves the report. created_at is set by the
// database (server time), never by the phone.
import { createAdminClient } from "@/lib/supabase/admin";
import { UUID, getDeviceId, rateLimitError } from "@/lib/reports";

const MAX_BYTES = 2 * 1024 * 1024; // 2 MB
const TYPES = ["image/webp", "image/jpeg"];

export async function POST(request: Request) {
  const deviceId = await getDeviceId();
  if (!deviceId) return Response.json({ error: "Osvježi stranicu i pokušaj ponovno." }, { status: 401 });

  const { canteenId, photoPath, thumbPath, status } = await request.json().catch(() => ({}));
  if (typeof canteenId !== "string" || !UUID.test(canteenId)) {
    return Response.json({ error: "Neispravan zahtjev." }, { status: 400 });
  }
  // Paths must look exactly like the ones /api/uploads creates.
  const path = new RegExp(`^${canteenId}/[0-9a-f-]{36}\\.(webp|jpg)$`);
  if (
    typeof photoPath !== "string" || !path.test(photoPath) ||
    thumbPath !== photoPath.replace(".", "_thumb.") ||
    ![null, "quiet", "busy", "packed"].includes(status ?? null)
  ) {
    return Response.json({ error: "Neispravan zahtjev." }, { status: 400 });
  }

  const admin = createAdminClient();
  // Checked again here, so nobody can skip /api/uploads and spam reports.
  const limited = await rateLimitError(admin, deviceId, canteenId);
  if (limited) return Response.json({ error: limited }, { status: 429 });

  // Server-side file check: both files exist, are images and not too big.
  const bucket = admin.storage.from("photos");
  for (const p of [photoPath, thumbPath]) {
    const { data } = await bucket.info(p);
    if (!data || !TYPES.includes(data.contentType ?? "") || (data.size ?? Infinity) > MAX_BYTES) {
      // Don't delete the files here: they could be someone else's. The daily cleanup removes leftovers.
      return Response.json({ error: "Slika nije ispravna. Pokušaj ponovno." }, { status: 400 });
    }
  }

  const { error } = await admin.from("reports").insert({
    canteen_id: canteenId,
    device_id: deviceId,
    photo_path: photoPath,
    thumb_path: thumbPath,
    status: status ?? null,
  });
  // From the database (migration 20261224000000_rate_limits.sql).
  if (error?.code === "P0001") return Response.json({ error: "Objavljuješ prečesto. Pokušaj kasnije." }, { status: 429 });
  if (error?.code === "23505") return Response.json({ error: "Ova slika je već objavljena." }, { status: 409 });
  if (error) {
    console.error(error);
    return Response.json({ error: "Greška na serveru. Pokušaj ponovno." }, { status: 500 });
  }

  return Response.json({ ok: true });
}
