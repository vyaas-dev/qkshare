import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  output: "standalone",
  experimental: {
    middlewareClientMaxBodySize: "5gb",
    serverActions: {
      bodySizeLimit: "5gb",
    },
  },
};

export default nextConfig;
