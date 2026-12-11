import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Hide the dev-only "N / Rendering…" badge. Errors still show when they happen.
  devIndicators: false,
  // react-pdf runs on the server only; keep it out of the bundler.
  serverExternalPackages: ["@react-pdf/renderer"],
  // Designed contracts can carry a few images (data URLs) in one autosave.
  experimental: {
    serverActions: { bodySizeLimit: "4mb" },
  },
  // The PDF routes read the font files from /fonts at runtime.
  outputFileTracingIncludes: {
    "/contracts/[id]/pdf": ["./fonts/**", "./public/fonts/doc/**"],
    "/sign/[token]/pdf": ["./fonts/**", "./public/fonts/doc/**"],
  },
};

export default nextConfig;
