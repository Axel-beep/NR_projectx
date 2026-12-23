// Supabase client with the SECRET key. It bypasses Row Level Security,
// so import it ONLY in server code (src/app/api/...), never in components.
import { createClient } from "@supabase/supabase-js";

export function createAdminClient() {
  return createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.SUPABASE_SECRET_KEY!,
    { auth: { persistSession: false } },
  );
}
