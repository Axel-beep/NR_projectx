// Shared server-side helpers for posting photos (used by /api/uploads and /api/reports).
import type { SupabaseClient } from "@supabase/supabase-js";
import { createClient } from "@/lib/supabase/server";

export const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;

// The visitor's anonymous Supabase user id (from the login cookie), or null.
export async function getDeviceId() {
  const supabase = await createClient();
  const { data } = await supabase.auth.getUser();
  return data.user?.id ?? null;
}

// Counts an upload request or arrival. Returns a Croatian error message if the
// device did it more than `max` times in an hour, else null.
export async function actionLimitError(admin: SupabaseClient, deviceId: string, action: "upload" | "arrival", max: number) {
  const { data: allowed, error } = await admin.rpc("allow_action", {
    device: deviceId, action_name: action, max_count: max, minutes: 60,
  });
  if (error) {
    console.error(error);
    return "Greška na serveru. Pokušaj ponovno.";
  }
  return allowed ? null : "Previše pokušaja. Pokušaj ponovno kasnije.";
}

// Returns a Croatian error message if the device posted too often, else null.
// Limits: 1 photo per canteen per 5 minutes, 10 photos per hour overall.
export async function rateLimitError(admin: SupabaseClient, deviceId: string, canteenId: string) {
  const ago = (minutes: number) => new Date(Date.now() - minutes * 60_000).toISOString();

  const { count: recentHere } = await admin
    .from("reports")
    .select("id", { count: "exact", head: true })
    .eq("device_id", deviceId)
    .eq("canteen_id", canteenId)
    .gte("created_at", ago(5));
  if (recentHere === null) return "Greška na serveru. Pokušaj ponovno.";
  if (recentHere >= 1) return "Već si nedavno objavio sliku ove menze. Pričekaj 5 minuta.";

  const { count: lastHour } = await admin
    .from("reports")
    .select("id", { count: "exact", head: true })
    .eq("device_id", deviceId)
    .gte("created_at", ago(60));
  if (lastHour === null) return "Greška na serveru. Pokušaj ponovno.";
  if (lastHour >= 10) return "Objavio si puno slika u zadnjih sat vremena. Pokušaj kasnije.";

  return null;
}
