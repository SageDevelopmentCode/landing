import type { NextConfig } from "next";
import imageSizes from "./app/lib/image-sizes.json";

const [smallestWidth, ...deviceWidths] = [...imageSizes.widths].sort((a, b) => a - b);

const nextConfig: NextConfig = {
  async redirects() {
    return [
      { source: '/vision', destination: '/', permanent: true },
      { source: '/rsvp', destination: '/apply', permanent: true },
      { source: '/shadow-tour', destination: '/shadow', permanent: true },
      { source: '/shadow-day/start', destination: '/shadow', permanent: true },
      { source: '/summer-2026', destination: '/school-year-2026-2027', permanent: true },
    ];
  },
  experimental: {
    serverActions: {
      bodySizeLimit: '100mb',
    },
  },
  async headers() {
    return [
      {
        // Resized photo copies from scripts/build-image-sizes.mjs.
        source: `${imageSizes.outputDir}:path*`,
        headers: [{ key: 'Cache-Control', value: 'public, max-age=86400, stale-while-revalidate=604800' }],
      },
    ];
  },
  images: {
    // Serve photos from build-time WebP copies instead of Vercel's paid image
    // service, which ran out of quota and broke new photos (see the loader).
    loader: 'custom',
    loaderFile: './app/lib/image-loader.ts',
    deviceSizes: deviceWidths,
    imageSizes: [smallestWidth],
    remotePatterns: [
      {
        protocol: 'https',
        hostname: 'vonuwpzepwrbdlectspd.supabase.co',
        pathname: '/storage/v1/object/public/**',
      },
      {
        protocol: 'https',
        hostname: 'vonuwpzepwrbdlectspd.supabase.co',
        pathname: '/storage/v1/object/sign/**',
      },
      {
        protocol: 'http',
        hostname: '127.0.0.1',
        pathname: '/storage/v1/object/**',
      },
    ],
  },
};

export default nextConfig;
