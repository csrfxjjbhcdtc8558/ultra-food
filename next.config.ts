import type { NextConfig } from "next";

/**
 * GitHub Pages serves static files only, so this build is a static export.
 * A project site lives under /<repo>/, so set NEXT_PUBLIC_BASE_PATH to
 * "/<repo>" when deploying there and leave it empty locally.
 */
const basePath = process.env.NEXT_PUBLIC_BASE_PATH ?? "";

const nextConfig: NextConfig = {
  reactStrictMode: true,
  output: "export",
  trailingSlash: true,
  basePath,
  images: { unoptimized: true },
  env: { NEXT_PUBLIC_BASE_PATH: basePath },
};

export default nextConfig;
