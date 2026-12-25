import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  /* config options here */
  cacheComponents: true,
  partialPrefetching: true,
  // Lets both test players be signed in at once: one on localhost, the other on 127.0.0.1.
  allowedDevOrigins: ["127.0.0.1"],
  // Artwork that rarely changes: kept for a week, then checked in the background while the kept copy shows.
  headers: async () =>
    ["/cars/:file*", "/helmets/:file*", "/models/:file*"].map((source) => ({
      source,
      headers: [{ key: "Cache-Control", value: "public, max-age=604800, stale-while-revalidate=2592000" }],
    })),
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
