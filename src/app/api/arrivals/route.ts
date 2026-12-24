// POST   /api/arrivals { canteenId, minutes, groupSize }  -> "I'm coming"
// DELETE /api/arrivals                                    -> cancel my arrival
// One active arrival per device: a new one cancels the old one.
import { createAdminClient } from "@/lib/supabase/admin";
import { UUID, actionLimitError, getDeviceId } from "@/lib/reports";

const MINUTES = [0, 5, 10, 15, 30];
const GROUP_SIZES = [1, 3, 5, 8]; // the form's choices 1, 2-3, 4-6, 7+

async function cancelMine(admin: ReturnType<typeof createAdminClient>, deviceId: string) {
  return admin.from("arrivals").update({ cancelled: true }).eq("device_id", deviceId).eq("cancelled", false);
}

export async function POST(request: Request) {
  const deviceId = await getDeviceId();
  if (!deviceId) return Response.json({ error: "Osvježi stranicu i pokušaj ponovno." }, { status: 401 });

  const { canteenId, minutes, groupSize } = await request.json().catch(() => ({}));
  if (typeof canteenId !== "string" || !UUID.test(canteenId) || !MINUTES.includes(minutes) || !GROUP_SIZES.includes(groupSize)) {
    return Response.json({ error: "Neispravan zahtjev." }, { status: 400 });
  }

  const admin = createAdminClient();
  const { data: canteen } = await admin.from("canteens").select("id").eq("id", canteenId).maybeSingle();
  if (!canteen) return Response.json({ error: "Menza ne postoji." }, { status: 404 });

  // Every new arrival refreshes all open pages, so limit them.
  const limited = await actionLimitError(admin, deviceId, "arrival", 10);
  if (limited) return Response.json({ error: limited }, { status: 429 });

  // Server time, never the phone's clock.
  const eta = new Date(Date.now() + minutes * 60_000).toISOString();
  const cancelled = await cancelMine(admin, deviceId);
  const { error } = cancelled.error
    ? cancelled
    : await admin.from("arrivals").insert({ canteen_id: canteenId, device_id: deviceId, group_size: groupSize, eta });
  if (error) {
    console.error(error);
    return Response.json({ error: "Greška na serveru. Pokušaj ponovno." }, { status: 500 });
  }

  return Response.json({ eta });
}

export async function DELETE() {
  const deviceId = await getDeviceId();
  if (!deviceId) return Response.json({ error: "Osvježi stranicu i pokušaj ponovno." }, { status: 401 });

  const { error } = await cancelMine(createAdminClient(), deviceId);
  if (error) {
    console.error(error);
    return Response.json({ error: "Greška na serveru. Pokušaj ponovno." }, { status: 500 });
  }
  return Response.json({ ok: true });
}
