"use client";

// Keeps server-rendered numbers (arrivals, latest photos) up to date:
// reloads the page's data when a new arrival or photo is inserted, and
// every 60 s to catch cancellations and expired arrivals.
// shortcut: cancels show up within 60 s, not instantly (Realtime doesn't send
// rows that become invisible); switch to a Realtime broadcast if that matters.
import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";

export default function LiveRefresh({ canteenId }: { canteenId?: string }) {
  const router = useRouter();

  useEffect(() => {
    const supabase = createClient();
    const filter = canteenId ? `canteen_id=eq.${canteenId}` : undefined;
    // Offline, a refresh would replace the page (and a photo not yet sent) with the offline page.
    const refresh = () => {
      if (navigator.onLine) router.refresh();
    };

    const channel = supabase
      .channel(`live-${canteenId ?? "all"}`)
      .on("postgres_changes", { event: "INSERT", schema: "public", table: "arrivals", filter }, refresh)
      .on("postgres_changes", { event: "INSERT", schema: "public", table: "reports", filter }, refresh)
      .subscribe();
    const timer = setInterval(refresh, 60_000);

    return () => {
      clearInterval(timer);
      supabase.removeChannel(channel);
    };
  }, [canteenId, router]);

  return null;
}
