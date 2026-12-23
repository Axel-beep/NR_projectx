// POST /api/sponsors { id, type: "view" | "click" }  (Feature 8)
// Counts sponsor views and clicks.
// shortcut: anyone could send fake counts; add a per-device limit if sponsors pay per view or click.
import { createAdminClient } from "@/lib/supabase/admin";
import { UUID } from "@/lib/reports";

export async function POST(request: Request) {
  const { id, type } = (await request.json().catch(() => null)) ?? {};
  if (typeof id !== "string" || !UUID.test(id) || !["view", "click"].includes(type)) {
    return Response.json({ error: "Neispravan zahtjev." }, { status: 400 });
  }
  const { error } = await createAdminClient().rpc("count_sponsor", { sponsor: id, clicked: type === "click" });
  if (error) {
    console.error(error);
    return Response.json({ error: "Greška na serveru." }, { status: 500 });
  }
  return Response.json({ ok: true });
}
