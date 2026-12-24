// Grey placeholder cards, shown while a page's data is loading.
export default function Loading() {
  return (
    <main className="mx-auto w-full max-w-3xl flex-1 px-4 py-6">
      <p role="status" className="text-muted">Učitavam…</p>
      <div aria-hidden className="mt-4 grid grid-cols-2 gap-3 motion-safe:animate-pulse sm:grid-cols-3">
        {[1, 2, 3, 4, 5, 6].map((n) => <div key={n} className="aspect-square rounded-2xl bg-primary-soft" />)}
      </div>
    </main>
  );
}
