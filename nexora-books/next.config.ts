import path from "node:path";
import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  serverExternalPackages: ["better-sqlite3"],
  // Dev is opened as http://127.0.0.1:3000 as well as localhost. Next 16 blocks
  // cross-origin requests to dev resources by default, and a blocked /_next/hmr
  // means the page never hydrates: the HTML is there, the shortcut bar is there,
  // and not one key or button works. Without this line the keyboard shell looks
  // completely broken while the code is fine.
  allowedDevOrigins: ["127.0.0.1"],
  // The repo tree above this app has its own package-lock.json; pin the root
  // so Turbopack file-watching and lockfile inference stay inside the app.
  turbopack: { root: path.join(__dirname) },
  // The pm2 hosts set these in nginx; the Docker image is fronted by Coolify's
  // Traefik proxy, which adds none of them, so the app now sends them itself.
  async headers() {
    return [
      {
        source: '/:path*',
        headers: [
          { key: 'Strict-Transport-Security', value: 'max-age=31536000; includeSubDomains' },
          { key: 'X-Content-Type-Options', value: 'nosniff' },
          { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
          { key: 'X-Frame-Options', value: 'DENY' },
        ],
      },
    ];
  },
};

export default nextConfig;
