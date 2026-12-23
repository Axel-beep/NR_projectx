// Canteen page: /menza/<slug>. Shows canteen info, the "Javi stanje"
// button, "Dolazim" with the arrivals count and the live photo feed (Features 1, 3, 4, 5).
import Link from "next/link";
import { notFound } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import ReportButton from "@/components/ReportButton";
import PhotoFeed from "@/components/PhotoFeed";
import ArrivalButton from "@/components/ArrivalButton";
import LiveRefresh from "@/components/LiveRefresh";
import SponsorCard from "@/components/SponsorCard";
import { REPORT_COLUMNS, type Report } from "@/lib/feed";
import { getSponsors } from "@/lib/sponsors";

// Sum of group sizes arriving in the next 15 minutes (plan section 5).
// RLS already returns only active arrivals (not cancelled, ETA < 10 min ago).
async function arrivingSoon(supabase: Awaited<ReturnType<typeof createClient>>, canteenId: string) {
  const in15min = new Date(Date.now() + 15 * 60_000).toISOString();
  const { data } = await supabase.from("arrivals").select("group_size").eq("canteen_id", canteenId).lte("eta", in15min);
  return (data ?? []).reduce((sum, a) => sum + a.group_size, 0);
}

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
  const [{ data: reports }, arriving, sponsors] = await Promise.all([
    supabase.from("reports").select(REPORT_COLUMNS).eq("canteen_id", canteen.id)
      .order("created_at", { ascending: false }).limit(20),
    arrivingSoon(supabase, canteen.id),
    getSponsors(supabase, canteen.id),
  ]);
  const footer = sponsors.find((s) => s.placement === "footer");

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
      <ArrivalButton canteenId={canteen.id} />
      {arriving > 0 && (
        <p className="mt-2 text-sm font-medium text-primary">
          🚶 Oko {arriving} {arriving === 1 ? "osoba stiže" : "ljudi stiže"} u idućih 15 min
        </p>
      )}
      <LiveRefresh canteenId={canteen.id} />

      <PhotoFeed canteenId={canteen.id} initial={(reports ?? []) as Report[]} sponsors={sponsors.filter((s) => s.placement === "feed")} />
      {footer && <div className="mt-6"><SponsorCard sponsor={footer} wide /></div>}
    </main>
  );
}
