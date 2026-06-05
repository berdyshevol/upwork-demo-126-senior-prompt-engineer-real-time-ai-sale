import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // This prototype lives inside a larger repo with its own lockfile; pin the
  // workspace root so Turbopack doesn't infer the parent directory.
  turbopack: { root: __dirname },
};

export default nextConfig;
