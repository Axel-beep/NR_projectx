// POST /api/flags { reportId, reason }  -> "Prijavi sliku" (Feature 7)
// One flag per device per photo. After 3 flags the photo is hidden until
// it is reviewed on /admin.
import { createAdminClient } from "@/lib/supabase/admin";
import { UUID, getDeviceId } from "@/lib/reports";
import { FLAG_REASONS } from "@/lib/flags";

const HIDE_AFTER = 3;

export async function POST(request: Request) {
  const deviceId = await getDeviceId();
  if (!deviceId) return Response.json({ error: "Osvježi stranicu i pokušaj ponovno." }, { status: 401 });

  const { reportId, reason } = await request.json().catch(() => ({}));
  if (typeof reportId !== "string" || !UUID.test(reportId) || typeof reason !== "string" || !Object.hasOwn(FLAG_REASONS, reason)) {
    return Response.json({ error: "Neispravan zahtjev." }, { status: 400 });
  }

  const admin = createAdminClient();
  const { error } = await admin.from("flags").insert({ report_id: reportId, device_id: deviceId, reason });
  // Postgres error codes: 23505 = this device already flagged it, 23503 = no such photo.
  if (error?.code === "23505") return Response.json({ error: "Već si prijavio ovu sliku." }, { status: 409 });
  if (error?.code === "23503") return Response.json({ error: "Slika više ne postoji." }, { status: 404 });
  if (error) return fail(error);

  // Count AFTER inserting, so the last of several simultaneous flags sees them all.
  const { count, error: countError } = await admin
    .from("flags")
    .select("id", { count: "exact", head: true })
    .eq("report_id", reportId);
  if (countError || count === null) return fail(countError);

  const { error: updateError } = await admin
    .from("reports")
    .update(count >= HIDE_AFTER ? { flag_count: count, hidden: true } : { flag_count: count })
    .eq("id", reportId);
  if (updateError) return fail(updateError);

  return Response.json({ ok: true });
}

function fail(error: unknown) {
  console.error(error);
  return Response.json({ error: "Greška na serveru. Pokušaj ponovno." }, { status: 500 });
}
