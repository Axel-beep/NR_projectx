import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Lets a phone on the same Wi-Fi use the dev server (npm run dev only).
  // shortcut: your PC's current IPs (Wi-Fi, iPhone USB hotspot); update them if they change.
  allowedDevOrigins: ["192.168.1.19", "172.20.10.5"],
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;

import('@opennextjs/cloudflare').then(m => m.initOpenNextCloudflareForDev());
