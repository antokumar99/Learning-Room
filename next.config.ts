import type { NextConfig } from "next";
import path from "node:path";

const nextConfig: NextConfig = {
  // Pin the root so a lockfile in a parent folder is never picked up.
  turbopack: { root: path.resolve(__dirname) },
};

export default nextConfig;
