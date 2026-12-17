import type { NextConfig } from "next";

// Static export so the site can be hosted anywhere (GitHub Pages, Vercel, S3).
// Set NEXT_PUBLIC_BASE_PATH=/inference when serving from a GitHub Pages project URL.
const basePath = process.env.NEXT_PUBLIC_BASE_PATH || "";

const config: NextConfig = {
  output: "export",
  trailingSlash: true,
  basePath,
  images: { unoptimized: true },
};
export default config;
