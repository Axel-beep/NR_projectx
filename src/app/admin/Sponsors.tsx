// Sponsors section of /admin (Feature 8): list with view/click counts,
// and forms to add, edit and delete. Only rendered for a logged-in admin.
import Image from "next/image";
import { createAdminClient } from "@/lib/supabase/admin";
import { PLACEMENTS, type Sponsor } from "@/lib/sponsors";

type SponsorRow = Sponsor & { active_from: string; active_to: string | null; views: number; clicks: number };

// "2026-12-24" in Croatian time, the format <input type="date"> needs.
const day = (date: string | Date) => new Date(date).toLocaleDateString("sv-SE", { timeZone: "Europe/Zagreb" });

const field = "mt-1 block w-full rounded-xl border border-border bg-background px-3 py-3 text-base";
const label = "block text-sm font-medium";

function SponsorForm({ sponsor: s }: { sponsor?: SponsorRow }) {
  return (
    <form method="post" action="/api/admin/sponsors" encType="multipart/form-data" className="mt-3 grid gap-3 sm:grid-cols-2">
      {s && <input type="hidden" name="id" value={s.id} />}
      <label className={label}>
        Naziv
        <input name="name" required defaultValue={s?.name} className={field} />
      </label>
      <label className={label}>
        Poveznica (nije obavezno)
        <input name="link_url" type="url" placeholder="https://" defaultValue={s?.link_url ?? ""} className={field} />
      </label>
      <label className={label}>
        Mjesto
        <select name="placement" defaultValue={s?.placement} className={field}>
          {Object.entries(PLACEMENTS).map(([value, text]) => <option key={value} value={value}>{text}</option>)}
        </select>
      </label>
      <label className={label}>
        Težina (veća = češće se prikazuje)
        <input name="weight" type="number" min={1} max={100} required defaultValue={s?.weight ?? 1} className={field} />
      </label>
      <label className={label}>
        Od
        <input name="active_from" type="date" required defaultValue={day(s?.active_from ?? new Date())} className={field} />
      </label>
      <label className={label}>
        Do (prazno = bez kraja)
        <input name="active_to" type="date" defaultValue={s?.active_to ? day(s.active_to) : ""} className={field} />
      </label>
      <label className={`${label} sm:col-span-2`}>
        Slika {s && "(prazno = ostaje ista)"}
        <input name="image" type="file" accept="image/webp,image/jpeg,image/png" required={!s} className={field} />
        <span className="font-normal text-muted">Do 500 KB. Vrh i dno: 1200×300, između slika: 800×600.</span>
      </label>
      <button name="action" value="save" className="rounded-xl bg-primary px-4 py-3 font-semibold text-on-primary hover:bg-primary-hover sm:col-span-2">
        {s ? "Spremi" : "Dodaj sponzora"}
      </button>
    </form>
  );
}

export default async function Sponsors() {
  const { data, error } = await createAdminClient()
    .from("sponsors")
    .select("id, name, image_url, link_url, placement, weight, active_from, active_to, views, clicks")
    .order("created_at", { ascending: false })
    .overrideTypes<SponsorRow[], { merge: false }>();
  if (error) console.error(error);

  const today = day(new Date());
  const state = (s: SponsorRow) =>
    day(s.active_from) > today ? "Još nije počeo" : s.active_to && day(s.active_to) < today ? "Završio" : "Aktivan";

  return (
    <section className="mt-10">
      <h2 className="text-2xl font-bold">Sponzori</h2>
      {error && <p className="mt-3 text-sm text-packed" role="alert">Ne mogu učitati sponzore. Pokušaj ponovno.</p>}

      <details className="mt-4 rounded-2xl border border-border bg-surface p-4">
        <summary className="cursor-pointer font-semibold">Novi sponzor</summary>
        <SponsorForm />
      </details>

      <ul className="mt-3 grid gap-3">
        {data?.map((s) => (
          <li key={s.id} className="rounded-2xl border border-border bg-surface p-4">
            <div className="flex items-center gap-3">
              <div className="relative h-16 w-24 shrink-0 bg-primary-soft">
                <Image src={s.image_url} alt="" fill unoptimized className="object-contain" />
              </div>
              <div>
                <p className="font-semibold">{s.name}</p>
                <p className="text-sm text-muted">{PLACEMENTS[s.placement]} · {state(s)}</p>
                <p className="text-sm">Prikazi: {s.views} · Klikovi: {s.clicks}</p>
              </div>
            </div>
            <details className="mt-3">
              <summary className="cursor-pointer py-2 text-sm font-medium">Uredi</summary>
              <SponsorForm sponsor={s} />
            </details>
            {/* Two taps, so nobody deletes a sponsor by accident. */}
            <details>
              <summary className="cursor-pointer py-2 text-sm font-medium text-packed">Obriši</summary>
              <form method="post" action="/api/admin/sponsors">
                <input type="hidden" name="id" value={s.id} />
                <p className="text-sm text-muted">Brišu se i brojevi prikaza i klikova.</p>
                <button name="action" value="delete" className="mt-2 rounded-xl bg-packed px-4 py-3 font-semibold text-on-primary">
                  Da, obriši
                </button>
              </form>
            </details>
          </li>
        ))}
      </ul>
    </section>
  );
}
