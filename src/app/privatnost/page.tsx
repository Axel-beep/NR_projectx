// Privacy page (Feature 9). Keep it true: update it when the site starts
// storing something new.
import type { Metadata } from "next";

export const metadata: Metadata = { title: "Privatnost – Menze uživo" };

const SECTIONS = [
  {
    title: "Slike su anonimne",
    text: "Nema registracije i ne tražimo ime ni e-mail. Tvoj preglednik dobije nasumičnu oznaku, spremljenu u kolačiću. Uz nju bilježimo tvoje slike, pokušaje slanja, dolaske i prijave slika, samo da spriječimo zloupotrebu i da možeš otkazati dolazak. Drugi posjetitelji ne vide tko je objavio sliku.",
  },
  {
    title: "Lokacija se uklanja",
    text: "Prije slanja tvoj preglednik ponovno sprema sliku bez skrivenih podataka, kao što su GPS lokacija i model mobitela.",
  },
  {
    title: "Slike se brišu nakon 24 sata",
    text: "Slika nakon 24 sata nestaje sa stranice. Datoteku zatim trajno briše čišćenje koje se pokreće jednom dnevno, najkasnije 48 sati nakon objave. Dolasci se brišu istim čišćenjem.",
  },
  {
    title: "Ljudi nisu tema slike",
    text: "Slikaj red, stolove ili hranu, a ne lica. Ako je netko u prvom planu, otvori sliku i odaberi „Prijavi sliku”. Nakon 3 prijave slika se automatski skriva.",
  },
  {
    title: "Usluge koje koristimo",
    text: "Stranica radi na Cloudflareu, a slike i podaci spremljeni su na Supabaseu. Cloudflare Turnstile pri prvom posjetu provjerava da nisi robot. Te usluge pritom obrađuju tehničke podatke kao što je IP adresa. Za sponzore brojimo samo ukupne prikaze i klikove, bez podataka o tome tko je kliknuo.",
  },
];

export default function PrivacyPage() {
  return (
    <main className="mx-auto w-full max-w-3xl flex-1 px-4 py-6">
      <h1 className="text-2xl font-bold">Privatnost</h1>
      {SECTIONS.map((s) => (
        <section key={s.title} className="mt-6">
          <h2 className="text-lg font-semibold">{s.title}</h2>
          <p className="mt-1">{s.text}</p>
        </section>
      ))}
    </main>
  );
}
