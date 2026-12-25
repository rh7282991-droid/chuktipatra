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
  async headers() {
    return [
      {
        source: "/:path*",
        headers: [
          // Nobody can put the signing or consent pages inside their own site.
          { key: "X-Frame-Options", value: "SAMEORIGIN" },
          { key: "X-Content-Type-Options", value: "nosniff" },
          // Private links (/i/…, /sign/…) never leak to other sites.
          { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
          // The camera is for photographing a signature.
          { key: "Permissions-Policy", value: "camera=(self), microphone=(), geolocation=()" },
        ],
      },
    ];
  },
  // The Dockerfile asks for a small self-contained server; other hosts use the normal build.
  output: process.env.BUILD_STANDALONE ? "standalone" : undefined,
  // The PDF routes read the font files at runtime.
  outputFileTracingIncludes: {
    "/contracts/[id]/pdf": ["./public/fonts/doc/**"],
    "/sign/[token]/pdf": ["./public/fonts/doc/**"],
    // The self-contained server also needs sharp's native library, which is easily missed.
    ...(process.env.BUILD_STANDALONE ? { "/**": ["./node_modules/sharp/**", "./node_modules/@img/**"] } : {}),
  },
};

export default nextConfig;
