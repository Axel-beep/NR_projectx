// Makes the site installable ("Add to Home Screen"). Served at /manifest.webmanifest.
import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    id: "/",
    name: "Menze uživo",
    short_name: "Menze uživo",
    description: "Pogledaj svježe slike iz studentskih menzi i javi da dolaziš - bez registracije.",
    lang: "hr",
    start_url: "/",
    display: "standalone",
    // A manifest can't read CSS variables: these are --background and --primary from globals.css.
    background_color: "#f6f8fb",
    theme_color: "#184898",
    icons: [
      { src: "/icon-192.png", sizes: "192x192", type: "image/png" },
      { src: "/icon-512.png", sizes: "512x512", type: "image/png" },
      // Extra blue around the logo, because Android cuts this one into a circle.
      { src: "/icon-maskable.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
  };
}
