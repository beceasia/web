/** @type {import('next').NextConfig} */
const nextConfig = {
  poweredByHeader: false,
  async headers() {
    return [
      {
        source: "/:path*",
        headers: [
          { key: "Referrer-Policy", value: "no-referrer" },
          { key: "X-Content-Type-Options", value: "nosniff" },
          { key: "X-Frame-Options", value: "SAMEORIGIN" },
          { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=(), browsing-topics=()" },
          { key: "Cross-Origin-Opener-Policy", value: "same-origin" },
          { key: "Cross-Origin-Resource-Policy", value: "same-origin" },
          { key: "Content-Security-Policy", value: "default-src 'self'; base-uri 'self'; form-action 'self'; frame-ancestors 'self'; object-src 'none'; script-src 'self' 'unsafe-inline'; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; font-src 'self' data:; connect-src 'self'; frame-src 'self'; media-src 'self' blob:; worker-src 'self' blob:; upgrade-insecure-requests" },
        ],
      },
      {
        source: "/scanner-sw.js",
        headers: [
          { key: "Service-Worker-Allowed", value: "/scanner" },
          { key: "Cache-Control", value: "no-cache, max-age=0, must-revalidate" },
        ],
      },
      {
        source: "/apps/scanner-sw.js",
        headers: [
          { key: "Service-Worker-Allowed", value: "/apps/scanner" },
          { key: "Cache-Control", value: "no-cache, max-age=0, must-revalidate" },
        ],
      },
      // Camera access only for local BECE Drop QR scanning; never microphone.
      ...["/apps/bece-drop", "/:locale(en|zh)/apps/bece-drop"].map(source => ({source, headers: [{key:"Permissions-Policy",value:"camera=(self), microphone=(), geolocation=(), browsing-topics=()"}]})),
      // WebAssembly only for the local audio converter and its engine worker.
      ...["/apps/audio-converter", "/:locale(en|zh)/apps/audio-converter", "/audio-engine/:path*"].map(source => ({
        source,
        headers: [{ key: "Content-Security-Policy", value: "default-src 'self'; base-uri 'self'; form-action 'self'; frame-ancestors 'self'; object-src 'none'; script-src 'self' 'unsafe-inline' 'wasm-unsafe-eval'; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; font-src 'self' data:; connect-src 'self'; frame-src 'self'; media-src 'self' blob:; worker-src 'self' blob:; upgrade-insecure-requests" }],
      })),
      {
        source: "/api/:path*",
        headers: [
          { key: "Cache-Control", value: "no-store" },
          { key: "X-Robots-Tag", value: "noindex, nofollow, noarchive" },
        ],
      },
    ];
  },
};

export default nextConfig;
