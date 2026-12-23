"use client";

// "Prijavi sliku" (Feature 7): pick a reason and send it to /api/flags.
import { useState } from "react";
import { FLAG_REASONS } from "@/lib/flags";

export default function FlagButton({ reportId }: { reportId: string }) {
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<string | null>(null);

  async function send(reason: string) {
    setBusy(true);
    setMessage(null);
    try {
      const res = await fetch("/api/flags", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ reportId, reason }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error ?? "Greška. Pokušaj ponovno.");
      setMessage("Hvala! Prijava je poslana.");
      setOpen(false);
    } catch (err) {
      setMessage((err as Error).message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div>
      {open ? (
        <>
          <p className="text-sm font-medium">Zašto prijavljuješ sliku?</p>
          <div className="mt-2 grid grid-cols-2 gap-2">
            {Object.entries(FLAG_REASONS).map(([value, label]) => (
              <button
                key={value}
                type="button"
                disabled={busy}
                onClick={() => send(value)}
                className="rounded-xl border border-border px-2 py-3 text-sm font-medium disabled:opacity-60"
              >
                {label}
              </button>
            ))}
          </div>
        </>
      ) : (
        <button type="button" onClick={() => setOpen(true)} className="rounded-xl border border-border px-3 py-3 text-sm font-medium">
          🚩 Prijavi sliku
        </button>
      )}
      {message && <p className="mt-2 text-sm" role="status">{message}</p>}
    </div>
  );
}
