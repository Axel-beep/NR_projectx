"use client";

// "Dolazim" (Feature 5): pick when you arrive and how many of you come.
// The browser remembers your arrival (localStorage) so it can show "Otkaži".
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";

const MINUTES = [
  { value: 0, label: "Sada" },
  { value: 5, label: "5 min" },
  { value: 10, label: "10 min" },
  { value: 15, label: "15 min" },
  { value: 30, label: "30 min" },
];
// Stored as one number per choice, so the server can add them up.
const GROUPS = [
  { value: 1, label: "1" },
  { value: 3, label: "2–3" },
  { value: 5, label: "4–6" },
  { value: 8, label: "7+" },
];
const STORAGE_KEY = "myArrival";
const EXPIRE_MS = 10 * 60_000; // an arrival ends 10 min after its ETA

type MyArrival = { canteenId: string; eta: string };

function chip(selected: boolean) {
  return `rounded-xl border px-2 py-3 text-sm font-medium ${
    selected ? "border-primary bg-primary text-on-primary" : "border-border bg-surface"
  }`;
}

export default function ArrivalButton({ canteenId }: { canteenId: string }) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [minutes, setMinutes] = useState(10);
  const [group, setGroup] = useState(1);
  const [mine, setMine] = useState<MyArrival | null>(null);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<string | null>(null);

  // Read the saved arrival once (localStorage only exists in the browser).
  useEffect(() => {
    const saved: MyArrival | null = JSON.parse(localStorage.getItem(STORAGE_KEY) ?? "null");
    // eslint-disable-next-line react-hooks/set-state-in-effect -- one-time read of browser storage
    if (saved && Date.now() < new Date(saved.eta).getTime() + EXPIRE_MS) setMine(saved);
  }, []);

  async function send(method: "POST" | "DELETE") {
    setBusy(true);
    setMessage(null);
    try {
      const res = await fetch("/api/arrivals", {
        method,
        headers: { "Content-Type": "application/json" },
        body: method === "POST" ? JSON.stringify({ canteenId, minutes, groupSize: group }) : undefined,
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error ?? "Greška. Pokušaj ponovno.");

      if (method === "POST") {
        const saved = { canteenId, eta: data.eta };
        localStorage.setItem(STORAGE_KEY, JSON.stringify(saved));
        setMine(saved);
        setOpen(false);
      } else {
        localStorage.removeItem(STORAGE_KEY);
        setMine(null);
      }
      router.refresh(); // update the counters on this page
    } catch (err) {
      setMessage((err as Error).message);
    } finally {
      setBusy(false);
    }
  }

  // Already coming here: show it with a cancel button.
  if (mine?.canteenId === canteenId) {
    const time = new Date(mine.eta).toLocaleTimeString("hr-HR", { hour: "2-digit", minute: "2-digit" });
    return (
      <div className="mt-3 flex items-center justify-between gap-2 rounded-2xl border border-border bg-surface p-3">
        <p className="text-sm">🚶 Javio si dolazak oko <strong>{time}</strong></p>
        <button type="button" onClick={() => send("DELETE")} disabled={busy} className="rounded-xl border border-border px-3 py-2 text-sm font-medium">
          Otkaži
        </button>
        {message && <p className="text-sm text-packed" role="alert">{message}</p>}
      </div>
    );
  }

  if (!open) {
    return (
      <div className="mt-3">
        <button
          type="button"
          onClick={() => setOpen(true)}
          className="block w-full rounded-2xl border-2 border-primary px-4 py-3 text-center font-semibold text-primary"
        >
          🚶 Dolazim
        </button>
        {mine && <p className="mt-1 text-xs text-muted">Ovo će zamijeniti tvoj dolazak u drugu menzu.</p>}
      </div>
    );
  }

  return (
    <div className="mt-3 rounded-2xl border border-border bg-surface p-4">
      <p className="text-sm font-medium">Za koliko stižeš?</p>
      <div className="mt-2 grid grid-cols-5 gap-1">
        {MINUTES.map((m) => (
          <button key={m.value} type="button" aria-pressed={minutes === m.value} onClick={() => setMinutes(m.value)} className={chip(minutes === m.value)}>
            {m.label}
          </button>
        ))}
      </div>

      <p className="mt-4 text-sm font-medium">Koliko vas dolazi?</p>
      <div className="mt-2 grid grid-cols-4 gap-1">
        {GROUPS.map((g) => (
          <button key={g.value} type="button" aria-pressed={group === g.value} onClick={() => setGroup(g.value)} className={chip(group === g.value)}>
            {g.label}
          </button>
        ))}
      </div>

      {message && <p className="mt-3 text-sm text-packed" role="alert">{message}</p>}

      <div className="mt-4 flex gap-2">
        <button type="button" onClick={() => setOpen(false)} disabled={busy} className="flex-1 rounded-xl border border-border px-4 py-3 font-medium">
          Odustani
        </button>
        <button
          type="button"
          onClick={() => send("POST")}
          disabled={busy}
          className="flex-1 rounded-xl bg-primary px-4 py-3 font-semibold text-on-primary hover:bg-primary-hover disabled:opacity-60"
        >
          {busy ? "Šaljem…" : "Javi dolazak"}
        </button>
      </div>
    </div>
  );
}
