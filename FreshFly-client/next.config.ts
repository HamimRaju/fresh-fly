import type { NextConfig } from "next";
import path from "node:path";

const nextConfig: NextConfig = {
  // Pin Turbopack root to this app (parent dirs contain unrelated lockfiles).
  turbopack: { root: path.dirname(__filename) },
};

export default nextConfig;
