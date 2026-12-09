/**
 * next/image loader (wired up in next.config.ts).
 *
 * Photos under public/assets are served from the WebP copies that
 * scripts/build-image-sizes.mjs makes at build time, instead of Vercel's
 * paid image service. Everything else (SVGs, Supabase URLs) is served as is.
 */
import sizes from "./image-sizes.json";

const WIDTHS = [...sizes.widths].sort((a, b) => a - b);
const PHOTO = /\.(jpe?g|png|webp)$/i;

type LoaderProps = { src: string; width: number; quality?: number };

export default function imageLoader({ src, width }: LoaderProps): string {
  const path = src.split(/[?#]/, 1)[0];
  const isLocalPhoto = path.startsWith(sizes.sourceDir) && PHOTO.test(path);

  // `#w=` tells the browser nothing new but keeps each srcset entry distinct,
  // and satisfies next/image's check that the loader uses the width.
  if (!isLocalPhoto || process.env.NODE_ENV !== "production") return `${src}#w=${width}`;

  const size = WIDTHS.find((w) => w >= width) ?? WIDTHS[WIDTHS.length - 1];
  const rel = path.slice(sizes.sourceDir.length);
  return encodeURI(`${sizes.outputDir}${size}/${safeDecode(rel)}.webp`);
}

function safeDecode(s: string): string {
  try {
    return decodeURI(s);
  } catch {
    return s;
  }
}
