// POST /api/admin  (plain HTML forms on /admin, Feature 7)
//   action=login + password | action=logout
//   action=restore + id     | action=delete + id   (admin only)
// Always redirects back to /admin.
import { cookies } from "next/headers";
import { createAdminClient } from "@/lib/supabase/admin";
import { UUID } from "@/lib/reports";
import { ADMIN_COOKIE, isAdmin } from "@/lib/adminSession";
import { SESSION_SECONDS, checkPassword, createToken } from "@/lib/adminToken";

// 303 = "now load this page with GET"
const back = (query = "") => new Response(null, { status: 303, headers: { Location: `/admin${query}` } });

export async function POST(request: Request) {
  const form = await request.formData().catch(() => new FormData());
  const action = form.get("action");
  const cookieStore = await cookies();

  if (action === "login") {
    if (!checkPassword(String(form.get("password") ?? ""), process.env.ADMIN_PASSWORD)) return back("?error=login");
    cookieStore.set(ADMIN_COOKIE, createToken(process.env.ADMIN_PASSWORD!), {
      httpOnly: true, // page scripts can't read it
      secure: process.env.NODE_ENV === "production",
      sameSite: "strict", // other websites can't send admin requests for you
      maxAge: SESSION_SECONDS,
      path: "/",
    });
    return back();
  }
  if (action === "logout") {
    cookieStore.delete(ADMIN_COOKIE);
    return back();
  }

  // Everything below needs a logged-in admin.
  if (!(await isAdmin())) return back("?error=session");
  const id = String(form.get("id") ?? "");
  if (!UUID.test(id)) return back("?error=action");
  const admin = createAdminClient();

  if (action === "restore") {
    // Start again from 0 flags; otherwise the next single flag would hide it again.
    const flags = await admin.from("flags").delete().eq("report_id", id);
    if (flags.error) return fail(flags.error);
    const { error } = await admin.from("reports").update({ hidden: false, flag_count: 0 }).eq("id", id);
    return error ? fail(error) : back();
  }

  if (action === "delete") {
    // Only hidden photos can be deleted here.
    const { data: report, error } = await admin
      .from("reports").select("photo_path, thumb_path").eq("id", id).eq("hidden", true).maybeSingle();
    if (error) return fail(error);
    if (!report) return back(); // already gone
    // Files first: if this fails the row stays, so you can try again.
    const files = await admin.storage.from("photos").remove([report.photo_path, report.thumb_path]);
    if (files.error) return fail(files.error);
    const row = await admin.from("reports").delete().eq("id", id); // its flags go with it
    return row.error ? fail(row.error) : back();
  }

  return back("?error=action");
}

function fail(error: unknown) {
  console.error("Admin action failed:", error);
  return back("?error=action");
}
