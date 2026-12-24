"use client";

// One sponsor (Feature 8): image, link and the "Sponzorirano" label.
// Counts a view when at least half of it is on screen, and every click.
import Image from "next/image";
import { useEffect, useRef, useState } from "react";
import type { Sponsor } from "@/lib/sponsors";

// sendBeacon also works while the browser is leaving the page.
const track = (id: string, type: "view" | "click") =>
  navigator.sendBeacon("/api/sponsors", JSON.stringify({ id, type }));

export default function SponsorCard({ sponsor, wide = false }: { sponsor: Sponsor; wide?: boolean }) {
  // Keep the first sponsor: LiveRefresh reloads page data often, and the
  // banner shouldn't jump (or count again) each time.
  const [s] = useState(sponsor);
  const box = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (!entry.isIntersecting) return;
        observer.disconnect(); // count once
        track(s.id, "view");
      },
      { threshold: 0.5 },
    );
    observer.observe(box.current!);
    return () => observer.disconnect();
  }, [s.id]);

  const image = (
    <div className={`relative bg-primary-soft ${wide ? "aspect-[4/1]" : "aspect-[4/3]"}`}>
      <Image src={s.image_url} alt={s.name} fill unoptimized className="object-contain" />
    </div>
  );

  return (
    <div ref={box} className="overflow-hidden rounded-2xl border border-border bg-surface">
      {s.link_url ? (
        <a href={s.link_url} target="_blank" rel="sponsored noopener noreferrer" onClick={() => track(s.id, "click")} className="block focus-visible:-outline-offset-2">
          {image}
        </a>
      ) : (
        image
      )}
      <p className="px-3 py-1 text-xs text-muted">Sponzorirano</p>
    </div>
  );
}
