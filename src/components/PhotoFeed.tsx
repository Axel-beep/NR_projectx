"use client";

// Photo feed for one canteen (Feature 4): newest first, thumbnails only,
// live updates through Supabase Realtime, older photos load on scroll,
// tap a photo to see it full size.
import Image from "next/image";
import { useEffect, useRef, useState } from "react";
import { createClient } from "@/lib/supabase/client";
import TimeAgo from "@/components/TimeAgo";
import FlagButton from "@/components/FlagButton";
import SponsorCard from "@/components/SponsorCard";
import { STATUSES } from "@/components/ReportButton";
import { REPORT_COLUMNS, type Report } from "@/lib/feed";
import type { Sponsor } from "@/lib/sponsors";

const PAGE_SIZE = 20;
const SPONSOR_EVERY = 5; // a sponsor card after every 5th photo
const OUTDATED_MS = 2 * 60 * 60 * 1000; // older than 2 h = greyed out

const supabase = createClient();
// Just builds the public link; no network request.
const url = (path: string) => supabase.storage.from("photos").getPublicUrl(path).data.publicUrl;

export default function PhotoFeed({ canteenId, initial, sponsors }: { canteenId: string; initial: Report[]; sponsors: Sponsor[] }) {
  const [reports, setReports] = useState(initial);
  const [hasMore, setHasMore] = useState(initial.length === PAGE_SIZE);
  const [loadError, setLoadError] = useState(false);
  const [open, setOpen] = useState<Report | null>(null); // photo shown full size
  const [now, setNow] = useState(() => Date.now());
  const bottom = useRef<HTMLDivElement>(null);
  const dialog = useRef<HTMLDialogElement>(null);

  // Re-check "outdated" every 30 s (TimeAgo updates its own label).
  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 30_000);
    return () => clearInterval(timer);
  }, []);

  // Live: new reports for this canteen appear at the top for everyone.
  useEffect(() => {
    const channel = supabase
      .channel(`reports-${canteenId}`)
      .on(
        "postgres_changes",
        { event: "INSERT", schema: "public", table: "reports", filter: `canteen_id=eq.${canteenId}` },
        (payload) => {
          const r = payload.new as Report;
          // Skip duplicates (e.g. the same row arriving twice).
          setReports((prev) => (prev.some((p) => p.id === r.id) ? prev : [r, ...prev]));
        },
      )
      .subscribe();
    return () => {
      supabase.removeChannel(channel);
    };
  }, [canteenId]);

  // Infinite scroll: when the bottom marker comes into view, load 20 older photos.
  useEffect(() => {
    if (!hasMore || loadError || !bottom.current) return;
    const oldest = reports[reports.length - 1]?.created_at;
    const observer = new IntersectionObserver(async ([entry]) => {
      if (!entry.isIntersecting) return;
      observer.disconnect(); // one request at a time
      const { data, error } = await supabase
        .from("reports")
        .select(REPORT_COLUMNS)
        .eq("canteen_id", canteenId)
        .lt("created_at", oldest)
        .order("created_at", { ascending: false })
        .limit(PAGE_SIZE);
      if (error) return setLoadError(true); // shows the "try again" button
      setReports((prev) => [...prev, ...(data as Report[])]);
      setHasMore(data.length === PAGE_SIZE);
    });
    observer.observe(bottom.current);
    return () => observer.disconnect();
  }, [reports, hasMore, loadError, canteenId]);

  // Open/close the native <dialog> (it handles Esc and focus for us).
  useEffect(() => {
    if (open) dialog.current?.showModal();
    else dialog.current?.close();
  }, [open]);

  if (reports.length === 0) {
    return (
      <section className="mt-6 rounded-2xl border border-dashed border-border bg-surface p-8 text-center">
        <p className="text-muted">Još nema slika – budi prvi!</p>
      </section>
    );
  }

  return (
    <section className="mt-6">
      <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3">
        {reports.flatMap((r, i) => {
          const outdated = now - new Date(r.created_at).getTime() > OUTDATED_MS;
          const status = STATUSES.find((s) => s.value === r.status);
          const photo = (
            <li key={r.id}>
              <button
                type="button"
                onClick={() => setOpen(r)}
                className={`block w-full overflow-hidden rounded-2xl border border-border bg-surface text-left ${outdated ? "grayscale" : ""}`}
              >
                <div className="relative aspect-[4/3] bg-primary-soft">
                  <Image src={url(r.thumb_path)} alt="Slika menze, otvori u punoj veličini" fill unoptimized className={`object-cover ${outdated ? "opacity-50" : ""}`} />
                  {status && (
                    <span className={`absolute left-2 top-2 rounded-full px-2 py-0.5 text-xs font-semibold text-on-primary ${status.className}`}>
                      {status.label}
                    </span>
                  )}
                </div>
                <p className="px-3 py-2 text-sm text-muted">
                  <TimeAgo date={r.created_at} />
                  {outdated && " · zastarjelo"}
                </p>
              </button>
            </li>
          );
          if ((i + 1) % SPONSOR_EVERY !== 0 || sponsors.length === 0) return [photo];
          const slot = (i + 1) / SPONSOR_EVERY - 1; // 0, 1, 2, ... takes the sponsors in turn
          return [photo, <li key={`sponsor-${slot}`}><SponsorCard sponsor={sponsors[slot % sponsors.length]} /></li>];
        })}
      </ul>
      {loadError ? (
        <div className="mt-4 text-center">
          <p className="text-sm text-danger" role="alert">Starije slike se ne mogu učitati.</p>
          <button type="button" onClick={() => setLoadError(false)} className="mt-2 rounded-xl border border-border px-4 py-3 font-medium">
            Pokušaj ponovno
          </button>
        </div>
      ) : (
        hasMore && <div ref={bottom} className="py-4 text-center text-sm text-muted">Učitavam…</div>
      )}

      {/* Full-size photo; loaded only when tapped, to save bandwidth. */}
      <dialog
        ref={dialog}
        aria-label="Slika menze"
        onClose={() => setOpen(null)}
        onClick={() => setOpen(null)}
        className="m-auto max-h-[90vh] max-w-[95vw] rounded-2xl bg-surface p-0 backdrop:bg-black/80"
      >
        {open && (
          <>
            {/* eslint-disable-next-line @next/next/no-img-element -- full photo from Storage, shown as-is */}
            <img src={url(open.photo_path)} alt="Slika menze u punoj veličini" className="mx-auto max-h-[65vh] w-auto" />
            {/* A tap anywhere closes the photo, except in this bar. */}
            <div className="flex items-start justify-between gap-2 p-3 text-foreground" onClick={(e) => e.stopPropagation()}>
              <FlagButton reportId={open.id} />
              <button type="button" onClick={() => setOpen(null)} className="rounded-xl border border-border px-3 py-3 text-sm font-medium">
                Zatvori
              </button>
            </div>
          </>
        )}
      </dialog>
    </section>
  );
}
