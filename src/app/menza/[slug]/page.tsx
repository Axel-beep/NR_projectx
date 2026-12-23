// Canteen page: /menza/<slug>. Shows canteen info, the "Javi stanje"
// button and the live photo feed (Features 1, 3 and 4).
import Link from "next/link";
import { notFound } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import ReportButton from "@/components/ReportButton";
import PhotoFeed from "@/components/PhotoFeed";
import { REPORT_COLUMNS, type Report } from "@/lib/feed";

export default async function CanteenPage({ params }: { params: Promise<{ slug: string }> }) {
  // In Next.js 16, params is a Promise.
  const { slug } = await params;
  const supabase = await createClient();

  const { data: canteen } = await supabase
    .from("canteens")
    .select("id, name, address, opening_hours, is_open")
    .eq("slug", slug)
    .maybeSingle();

  if (!canteen) notFound();

  // 20 newest photos; RLS already hides flagged ones and those older than 24 h.
  const { data: reports } = await supabase
    .from("reports")
    .select(REPORT_COLUMNS)
    .eq("canteen_id", canteen.id)
    .order("created_at", { ascending: false })
    .limit(20);

  return (
    <main className="mx-auto w-full max-w-3xl flex-1 px-4 py-6">
      <Link href="/" className="text-sm text-muted">← Sve menze</Link>

      <h1 className="mt-2 text-2xl font-bold">{canteen.name}</h1>
      {canteen.address && <p className="text-sm text-muted">{canteen.address}</p>}
      {!canteen.is_open && <p className="mt-2 text-sm font-medium text-packed">Trenutno zatvoreno</p>}
      {canteen.opening_hours && (
        <p className="mt-3 whitespace-pre-line text-sm text-muted">{canteen.opening_hours}</p>
      )}

      <ReportButton canteenId={canteen.id} />

      <PhotoFeed canteenId={canteen.id} initial={(reports ?? []) as Report[]} />
    </main>
  );
}
