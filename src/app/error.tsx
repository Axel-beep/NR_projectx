"use client";

// Shown when a page crashes or its data can't be loaded.
import { useEffect } from "react";

export default function ErrorPage({ error, retry }: { error: unknown; retry: () => void }) {
  useEffect(() => console.error(error), [error]);

  return (
    <main className="mx-auto w-full max-w-3xl flex-1 px-4 py-12 text-center">
      <h1 className="text-2xl font-bold">Nešto je pošlo po zlu</h1>
      <p className="mt-2 text-muted" role="alert">Stranica se ne može učitati. Pokušaj ponovno za koji trenutak.</p>
      <button type="button" onClick={() => retry()} className="mt-6 rounded-2xl bg-primary px-6 py-4 font-semibold text-on-primary hover:bg-primary-hover">
        Pokušaj ponovno
      </button>
    </main>
  );
}
