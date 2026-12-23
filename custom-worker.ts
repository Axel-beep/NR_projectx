// Our Cloudflare Worker entry (wrangler.jsonc "main" points here).
// The Worker that OpenNext generates only answers web requests, so we wrap
// it and add a "scheduled" handler for the daily Cron Trigger (Feature 6).
// See https://opennext.js.org/cloudflare/howtos/custom-worker
// This file is excluded from tsconfig: .open-next/worker.js only exists after a build.
import { default as handler } from "./.open-next/worker.js";

type Env = { CRON_SECRET?: string };
type Ctx = { waitUntil(promise: Promise<unknown>): void };

const worker = {
  fetch: handler.fetch,

  // Runs on the schedule in wrangler.jsonc ("triggers.crons").
  async scheduled(_controller: unknown, env: Env, ctx: Ctx) {
    // Call our own /api/cleanup route through the Next.js app, with the secret.
    const request = new Request("https://cron.internal/api/cleanup", {
      method: "POST",
      headers: { authorization: `Bearer ${env.CRON_SECRET}` },
    });
    ctx.waitUntil(
      handler.fetch(request, env, ctx).then(async (res: Response) => {
        console.log("Cleanup", res.status, await res.text());
      }),
    );
  },
};

export default worker;
