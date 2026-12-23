// Is the current visitor logged in as admin? (server only)
import { cookies } from "next/headers";
import { checkToken } from "@/lib/adminToken";

export const ADMIN_COOKIE = "admin_session";

// Reload /admin after a form post. 303 = "now load this page with GET".
export const backToAdmin = (query = "") =>
  new Response(null, { status: 303, headers: { Location: `/admin${query}` } });

export async function isAdmin() {
  return checkToken((await cookies()).get(ADMIN_COOKIE)?.value, process.env.ADMIN_PASSWORD);
}
