/**
 * Makes resized WebP copies of every photo in public/assets, so next/image can
 * serve them without Vercel's paid image service (see app/lib/image-loader.ts).
 *
 *   public/assets/a/b 2.JPG -> public/assets-sized/<width>/a/b 2.JPG.webp
 *
 * Runs before `next build`. Results are cached in .next/cache/assets-sized by
 * file contents and WebP quality, so only new or changed photos are processed
 * on later builds.
 */
import crypto from "node:crypto";
import fs from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import sharp from "sharp";

const ROOT = path.resolve(import.meta.dirname, "..");
const config = JSON.parse(await fs.readFile(path.join(ROOT, "app/lib/image-sizes.json"), "utf8"));
const WIDTHS = [...config.widths].sort((a, b) => a - b);
const SOURCE = path.join(ROOT, "public", config.sourceDir);
const OUTPUT = path.join(ROOT, "public", config.outputDir);
const CACHE = path.join(ROOT, ".next/cache/assets-sized");
const EXTENSIONS = new Set([".jpg", ".jpeg", ".png", ".webp"]);
// Bump when hardcoded encoding changes (rotate, enlargement, WebP format).
// Quality is already part of the per-photo hash below.
const VERSION = "1";

async function listImages(dir) {
  const out = [];
  for (const entry of await fs.readdir(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) out.push(...(await listImages(full)));
    else if (entry.isFile() && EXTENSIONS.has(path.extname(entry.name).toLowerCase())) out.push(full);
  }
  return out;
}

async function exists(file) {
  return fs.access(file).then(() => true, () => false);
}

/** Writes to a temp file and renames it into place, so readers never see a partial file. */
async function writeAtomic(file, buf) {
  const tmp = `${file}.${process.pid}.${crypto.randomUUID()}.tmp`;
  await fs.writeFile(tmp, buf);
  await fs.rename(tmp, file);
}

// Identical photos share cache files, so they share one job per content hash.
const jobs = new Map();

/** Returns the cache file for each width, creating any that are missing. */
async function processImage(file) {
  const input = await fs.readFile(file);
  const hash = crypto
    .createHash("sha1")
    .update(VERSION)
    .update(`\0quality:${config.quality}\0`)
    .update(input)
    .digest("hex");
  let job = jobs.get(hash);
  const created = !job;
  if (created) jobs.set(hash, (job = makeSizes(hash, input)));
  const { cached, fresh } = await job;
  // Only the first copy of a duplicate photo counts as resized.
  return { cached, fresh: created && fresh };
}

async function makeSizes(hash, input) {
  const cached = WIDTHS.map((w) => path.join(CACHE, `${hash}-${w}.webp`));
  if ((await Promise.all(cached.map(exists))).every(Boolean)) return { cached, fresh: false };

  const base = sharp(input, { failOn: "error" }).rotate();
  const { width: sourceWidth } = await base.clone().metadata().then(async (meta) => {
    // .rotate() swaps width and height for portrait photos taken sideways.
    const sideways = (meta.orientation ?? 1) >= 5;
    return { width: sideways ? meta.height : meta.width };
  });

  let atFullSize = null; // every width >= the photo's own width gets the same file
  for (let i = 0; i < WIDTHS.length; i++) {
    const w = WIDTHS[i];
    let buf;
    if (w >= sourceWidth && atFullSize) buf = atFullSize;
    else {
      buf = await base.clone().resize({ width: w, withoutEnlargement: true }).webp({ quality: config.quality }).toBuffer();
      if (w >= sourceWidth) atFullSize = buf;
    }
    await writeAtomic(cached[i], buf);
  }
  return { cached, fresh: true };
}

async function main() {
  const started = Date.now();
  await fs.mkdir(CACHE, { recursive: true });
  await fs.rm(OUTPUT, { recursive: true, force: true });

  const files = await listImages(SOURCE);
  const used = new Set();
  const failures = [];
  let made = 0;
  let next = 0;

  async function worker() {
    while (next < files.length) {
      const file = files[next++];
      const rel = path.relative(SOURCE, file);
      try {
        const { cached, fresh } = await processImage(file);
        if (fresh) made++;
        for (let i = 0; i < WIDTHS.length; i++) {
          used.add(path.basename(cached[i]));
          const dest = path.join(OUTPUT, String(WIDTHS[i]), `${rel}.webp`);
          await fs.mkdir(path.dirname(dest), { recursive: true });
          await fs.copyFile(cached[i], dest);
        }
      } catch (error) {
        failures.push(`${rel}: ${error.message}`);
      }
    }
  }

  sharp.concurrency(1);
  await Promise.all(Array.from({ length: Math.max(2, os.availableParallelism()) }, worker));

  if (failures.length) {
    console.error(`Could not resize ${failures.length} photo(s) in public/assets:\n  ${failures.join("\n  ")}`);
    process.exit(1);
  }

  // Keep the cache to photos that still exist.
  for (const name of await fs.readdir(CACHE)) {
    if (!used.has(name)) await fs.rm(path.join(CACHE, name), { force: true });
  }

  const seconds = ((Date.now() - started) / 1000).toFixed(1);
  console.log(`Photo sizes: ${files.length} photos, ${made} resized, ${files.length - made} from cache (${seconds}s)`);
}

await main();
