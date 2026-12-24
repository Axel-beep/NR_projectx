"use client";

// Turns on public/sw.js (the offline page). Not in `npm run dev`, where a
// service worker would only get in the way.
import { useEffect } from "react";

export default function ServiceWorker() {
  useEffect(() => {
    if (process.env.NODE_ENV === "production") navigator.serviceWorker?.register("/sw.js").catch(console.error);
  }, []);
  return null;
}
