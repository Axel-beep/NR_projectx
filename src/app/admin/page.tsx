// /admin (Feature 7): password login, then the list of hidden photos with
// "Vrati" (restore) and "Obriši" (delete), and the sponsors (Feature 8).
import type { Metadata } from "next";
import Image from "next/image";
import TimeAgo from "@/components/TimeAgo";
import Sponsors from "./Sponsors";
import { createAdminClient } from "@/lib/supabase/admin";
import { isAdmin } from "@/lib/adminSession";
import { FLAG_REASONS } from "@/lib/flags";

export const metadata: Metadata = { title: "Admin – Menze uživo", robots: { index: false } };

const ERRORS: Record<string, string> = {
  login: "Pogrešna lozinka.",
  session: "Prijava je istekla. Prijavi se ponovno.",
  sponsor: "Provjeri podatke o sponzoru: poveznica mora početi s https://, a kraj ne smije biti prije početka.",
  image: "Slika mora biti WebP, JPEG ili PNG, najviše 500 KB.",
  action: "Radnja nije uspjela. Pokušaj ponovno.",
};

type HiddenReport = {
  id: string;
  photo_path: string;
  thumb_path: string;
  created_at: string;
  canteens: { name: string } | null;
  flags: { reason: string | null }[];
};

export default async function AdminPage({ searchParams }: { searchParams: Promise<{ error?: string }> }) {
  const { error: errorKey } = await searchParams;
  const message = errorKey && ERRORS[errorKey];
  const errorText = message && <p className="mt-3 text-sm text-packed" role="alert">{message}</p>;

  if (!(await isAdmin())) {
    return (
      <main className="mx-auto w-full max-w-sm flex-1 px-4 py-6">
        <h1 className="text-2xl font-bold">Admin</h1>
        {errorText}
        <form method="post" action="/api/admin" className="mt-4">
          <input type="hidden" name="action" value="login" />
          <label className="block text-sm font-medium">
            Lozinka
            <input
              type="password"
              name="password"
              required
              autoComplete="current-password"
              className="mt-1 block w-full rounded-xl border border-border bg-surface px-3 py-3 text-base"
            />
          </label>
          <button className="mt-4 w-full rounded-xl bg-primary px-4 py-3 font-semibold text-on-primary hover:bg-primary-hover">
            Prijavi se
          </button>
        </form>
      </main>
    );
  }

  const admin = createAdminClient();
  const { data, error } = await admin
    .from("reports")
    .select("id, photo_path, thumb_path, created_at, canteens(name), flags(reason)")
    .eq("hidden", true)
    .order("created_at", { ascending: false })
    .limit(100)
    .overrideTypes<HiddenReport[], { merge: false }>();
  if (error) console.error(error);
  const url = (path: string) => admin.storage.from("photos").getPublicUrl(path).data.publicUrl;

  return (
    <main className="mx-auto w-full max-w-3xl flex-1 px-4 py-6">
      <div className="flex items-center justify-between gap-2">
        <h1 className="text-2xl font-bold">Skrivene slike</h1>
        <form method="post" action="/api/admin">
          <button name="action" value="logout" className="rounded-xl border border-border px-3 py-2 text-sm font-medium">
            Odjavi se
          </button>
        </form>
      </div>
      {errorText}
      {error && <p className="mt-3 text-sm text-packed" role="alert">Ne mogu učitati slike. Pokušaj ponovno.</p>}
      {data?.length === 0 && <p className="mt-6 text-muted">Nema skrivenih slika.</p>}

      <ul className="mt-4 grid gap-3 sm:grid-cols-2">
        {data?.map((r) => (
          <li key={r.id} className="overflow-hidden rounded-2xl border border-border bg-surface">
            <a href={url(r.photo_path)} target="_blank" rel="noreferrer" className="relative block aspect-[4/3] bg-primary-soft">
              <Image src={url(r.thumb_path)} alt="Otvori sliku u punoj veličini" fill unoptimized className="object-cover" />
            </a>
            <div className="p-3">
              <p className="font-semibold">{r.canteens?.name}</p>
              <p className="text-sm text-muted"><TimeAgo date={r.created_at} /></p>
              <p className="mt-1 text-sm">
                Prijave: {r.flags.map((f) => FLAG_REASONS[f.reason ?? "other"]).join(", ")}
              </p>
              <form method="post" action="/api/admin" className="mt-3 flex gap-2">
                <input type="hidden" name="id" value={r.id} />
                <button name="action" value="restore" className="flex-1 rounded-xl border border-border px-4 py-3 font-medium">
                  Vrati
                </button>
                <button name="action" value="delete" className="flex-1 rounded-xl bg-packed px-4 py-3 font-semibold text-on-primary">
                  Obriši
                </button>
              </form>
            </div>
          </li>
        ))}
      </ul>

      <Sponsors />
    </main>
  );
}
