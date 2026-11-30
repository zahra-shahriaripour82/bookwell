import type { NextConfig } from "next";

// Where the API lives. Locally it's your Nest server. On Render we'll set API_URL.
const API_URL = process.env.API_URL ?? "http://localhost:3001";

const nextConfig: NextConfig = {
  cacheComponents: true,
  partialPrefetching: true,
  async rewrites() {
    return [
      // /api/auth/login on our site → API_URL/auth/login
      { source: "/api/:path*", destination: `${API_URL}/:path*` },
    ];
  },
};

export default nextConfig;
