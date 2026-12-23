// Sponsor slots (Feature 8), shared by the pages, PhotoFeed and /admin.
import type { SupabaseClient } from "@supabase/supabase-js";

export type Sponsor = { id: string; name: string; image_url: string; link_url: string | null; placement: string; weight: number };

export const PLACEMENTS: Record<string, string> = {
  top: "Vrh početne stranice",
  feed: "Između slika",
  footer: "Dno stranice",
};

// Random order where a sponsor with weight 2 comes first twice as often as one with weight 1.
export function weightedShuffle<T extends { weight: number }>(items: T[]) {
  return items
    .map((item) => ({ item, key: -Math.log(1 - Math.random()) / item.weight }))
    .sort((a, b) => a.key - b.key)
    .map(({ item }) => item);
}

// Sponsors running right now (RLS checks the dates), in random weighted order.
// Without canteenId: only sponsors that are not tied to one canteen.
export async function getSponsors(supabase: SupabaseClient, canteenId?: string) {
  const query = supabase.from("sponsors").select("id, name, image_url, link_url, placement, weight");
  const { data, error } = await (canteenId
    ? query.or(`canteen_id.is.null,canteen_id.eq.${canteenId}`)
    : query.is("canteen_id", null));
  if (error) console.error(error); // the page still works without sponsors
  return weightedShuffle((data ?? []) as Sponsor[]);
}
