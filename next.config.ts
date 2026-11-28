import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  experimental: {
    // Birth certificates may be up to 5 MB; leave headroom for the other fields.
    serverActions: { bodySizeLimit: "6mb" },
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
