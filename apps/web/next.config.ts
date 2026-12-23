import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Standalone output: a self-contained server for the Docker image (see apps/web/Dockerfile).
  output: "standalone",
  // File watching through Docker bind mounts on Windows needs polling.
  // Only docker-compose.dev.yml sets WATCH_POLL_INTERVAL_MS; local dev is unaffected.
  ...(process.env.WATCH_POLL_INTERVAL_MS && {
    watchOptions: { pollIntervalMs: Number(process.env.WATCH_POLL_INTERVAL_MS) },
  }),
  // Arabic first. The language link in the header switches to English.
  redirects: async () => [{ source: "/", destination: "/ar", permanent: false }],
  headers: async () => [
    {
      source: "/:path*",
      headers: [
        { key: "Content-Security-Policy", value: "frame-ancestors 'none'" }, // no other site can put ours in a frame
        { key: "X-Content-Type-Options", value: "nosniff" },
        { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
      ],
    },
  ],
  cacheComponents: true,
  partialPrefetching: true,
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
