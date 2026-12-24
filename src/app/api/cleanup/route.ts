// POST /api/cleanup  (header: Authorization: Bearer <CRON_SECRET>)
// Daily cleanup (Feature 6), started by the Cloudflare Cron Trigger in
// custom-worker.ts. Deletes photo files and reports older than 24 hours
// and arrivals that are over, and old rate limit counts. Running it also keeps Supabase from pausing.
import { createAdminClient } from "@/lib/supabase/admin";

const DAY_MS = 24 * 60 * 60 * 1000;

export async function POST(request: Request) {
  // Only callers who know the secret may run this.
  const secret = process.env.CRON_SECRET;
  if (!secret || request.headers.get("authorization") !== `Bearer ${secret}`) {
    return Response.json({ error: "Unauthorized" }, { status: 401 });
  }

  const admin = createAdminClient();
  const bucket = admin.storage.from("photos");
  const dayAgo = new Date(Date.now() - DAY_MS).toISOString();
  const tenMinAgo = new Date(Date.now() - 10 * 60_000).toISOString();

  // 1. Photo files older than 24 h. Going by file age (not by report rows)
  //    also removes files from uploads that were never finished.
  //    Files live in one folder per canteen: photos/<canteenId>/<file>.
  let filesDeleted = 0;
  const { data: folders, error: foldersError } = await bucket.list("", { limit: 1000 });
  if (foldersError) return fail("list folders", foldersError);
  for (const folder of folders) {
    // shortcut: max 1000 oldest files per canteen per run; fine at one run a day.
    const { data: files, error } = await bucket.list(folder.name, {
      limit: 1000,
      sortBy: { column: "created_at", order: "asc" },
    });
    if (error) return fail("list files", error);
    const old = files.filter((f) => f.created_at && f.created_at < dayAgo).map((f) => `${folder.name}/${f.name}`);
    if (old.length > 0) {
      const { error: removeError } = await bucket.remove(old);
      if (removeError) return fail("remove files", removeError);
      filesDeleted += old.length;
    }
  }

  // 2. Report rows older than 24 h (their flags are deleted with them).
  const reports = await admin.from("reports").delete({ count: "exact" }).lt("created_at", dayAgo);
  if (reports.error) return fail("delete reports", reports.error);

  // 3. Arrivals that are over: cancelled, or ETA more than 10 min ago.
  const arrivals = await admin
    .from("arrivals")
    .delete({ count: "exact" })
    .or(`cancelled.eq.true,eta.lt.${tenMinAgo}`);
  if (arrivals.error) return fail("delete arrivals", arrivals.error);

  // 4. Rate limit counts older than 24 h.
  const actions = await admin.from("device_actions").delete().lt("created_at", dayAgo);
  if (actions.error) return fail("delete device actions", actions.error);

  const result = { filesDeleted, reportsDeleted: reports.count, arrivalsDeleted: arrivals.count };
  console.log("Cleanup done:", result);
  return Response.json(result);
}

function fail(step: string, error: unknown) {
  console.error(`Cleanup failed at "${step}":`, error);
  return Response.json({ error: `Cleanup failed at ${step}` }, { status: 500 });
}
