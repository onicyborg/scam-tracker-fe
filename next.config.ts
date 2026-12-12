import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  output: "standalone",
  async rewrites() {
    const origin = process.env.API_ORIGIN;
    return origin ? [{ source: "/socket.io", destination: new URL("/socket.io", origin).href }] : [];
  },
};

export default nextConfig;
