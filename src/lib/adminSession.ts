// Is the current visitor logged in as admin? (server only)
import { cookies } from "next/headers";
import { checkToken } from "@/lib/adminToken";

export const ADMIN_COOKIE = "admin_session";

export async function isAdmin() {
  return checkToken((await cookies()).get(ADMIN_COOKIE)?.value, process.env.ADMIN_PASSWORD);
}
