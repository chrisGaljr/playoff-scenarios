import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  /* config options here */
  cacheComponents: true,
  partialPrefetching: true,
  // The NFL calculator is the only page; send the home page straight to it.
  async redirects() {
    return [{ source: "/", destination: "/nfl", permanent: false }];
  },
  // League rules are read at request time (src/lib/rules/load.ts), so ship them with every route.
  outputFileTracingIncludes: {
    "/*": ["./config/leagues/**/*.json"],
  },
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
