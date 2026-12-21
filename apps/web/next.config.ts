import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Standalone output: a self-contained server for the Docker image (see apps/web/Dockerfile).
  output: "standalone",
  // File watching through Docker bind mounts on Windows needs polling.
  // Only docker-compose.dev.yml sets WATCH_POLL_INTERVAL_MS; local dev is unaffected.
  ...(process.env.WATCH_POLL_INTERVAL_MS && {
    watchOptions: { pollIntervalMs: Number(process.env.WATCH_POLL_INTERVAL_MS) },
  }),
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
