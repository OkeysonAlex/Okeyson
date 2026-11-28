import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  experimental: {
    // Birth certificates may be up to 5 MB. The limit is set well above that so the
    // app's own check (with a clear field error) is what rejects oversized files.
    serverActions: { bodySizeLimit: "10mb" },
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
