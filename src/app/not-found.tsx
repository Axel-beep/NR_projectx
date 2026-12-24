// Shown for addresses that don't exist (404).
import Link from "next/link";

export default function NotFound() {
  return (
    <main className="mx-auto w-full max-w-3xl flex-1 px-4 py-12 text-center">
      <h1 className="text-2xl font-bold">Stranica ne postoji</h1>
      <Link href="/" className="mt-6 inline-block rounded-2xl bg-primary px-6 py-4 font-semibold text-on-primary hover:bg-primary-hover">
        Sve menze
      </Link>
    </main>
  );
}
