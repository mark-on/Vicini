import type { NextConfig } from "next";

const apiOrigin = process.env.VICINI_API_ORIGIN?.replace(/\/+$/, "");

const nextConfig: NextConfig = {
  serverExternalPackages: ["better-sqlite3"],
  async rewrites() {
    if (!apiOrigin) return [];
    return [
      {
        source: "/api/:path*",
        destination: `${apiOrigin}/api/:path*`,
      },
    ];
  },
};

export default nextConfig;
