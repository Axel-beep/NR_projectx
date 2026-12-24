// POST /api/uploads { canteenId, type }
// Checks the rate limit, then returns signed upload links for the photo
// and its thumbnail in the "photos" storage bucket.
import { createAdminClient } from "@/lib/supabase/admin";
import { UUID, actionLimitError, getDeviceId, rateLimitError } from "@/lib/reports";

export async function POST(request: Request) {
  const deviceId = await getDeviceId();
  if (!deviceId) return Response.json({ error: "Osvježi stranicu i pokušaj ponovno." }, { status: 401 });

  const { canteenId, type } = await request.json().catch(() => ({}));
  if (typeof canteenId !== "string" || !UUID.test(canteenId) || !["image/webp", "image/jpeg"].includes(type)) {
    return Response.json({ error: "Neispravan zahtjev." }, { status: 400 });
  }

  const admin = createAdminClient();
  const { data: canteen } = await admin.from("canteens").select("id").eq("id", canteenId).maybeSingle();
  if (!canteen) return Response.json({ error: "Menza ne postoji." }, { status: 404 });

  // The second check counts upload links too, so nobody can fill the storage with unposted files.
  const limited = (await rateLimitError(admin, deviceId, canteenId)) ?? (await actionLimitError(admin, deviceId, "upload", 20));
  if (limited) return Response.json({ error: limited }, { status: 429 });

  // Random file name, so nobody can guess or overwrite other photos.
  const ext = type === "image/jpeg" ? "jpg" : "webp";
  const id = crypto.randomUUID();
  const bucket = admin.storage.from("photos");
  const photo = await bucket.createSignedUploadUrl(`${canteenId}/${id}.${ext}`);
  const thumb = await bucket.createSignedUploadUrl(`${canteenId}/${id}_thumb.${ext}`);
  if (photo.error || thumb.error) {
    console.error(photo.error ?? thumb.error);
    return Response.json({ error: "Greška na serveru. Pokušaj ponovno." }, { status: 500 });
  }

  return Response.json({
    photo: { path: photo.data.path, token: photo.data.token },
    thumb: { path: thumb.data.path, token: thumb.data.token },
  });
}
