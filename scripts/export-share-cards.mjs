/**
 * Saves the link-preview cards in app/og-studio as 1200×630 JPGs.
 * Start the dev server first, then:
 *   npm run og:export            (all cards)
 *   npm run og:export friday     (just one)
 */
import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";
import { chromium } from "@playwright/test";
import sharp from "sharp";

const BASE = process.env.OG_BASE_URL ?? "http://localhost:3000";
const MAX_BYTES = 300 * 1024; // WhatsApp skips heavier images
const cards = process.argv.length > 2 ? process.argv.slice(2) : ["home", "friday", "apply", "tour"];

// The installed Chrome, so there is no Playwright browser download to keep up to date.
const browser = await chromium.launch({ channel: "chrome" });
try {
  const page = await browser.newPage({ viewport: { width: 1200, height: 630 }, deviceScaleFactor: 2, reducedMotion: "reduce" });
  // Only the local site and its fonts: keeps exports out of the Meta Pixel and analytics.
  await page.route((url) => url.origin !== new URL(BASE).origin, (route) => route.abort());

  for (const card of cards) {
    const response = await page.goto(`${BASE}/og-studio/${card}`, { waitUntil: "load" });
    if (!response?.ok()) throw new Error(`/og-studio/${card} returned ${response?.status()}`);
    await page.addStyleTag({ content: "nextjs-portal{display:none!important}" });
    await page.evaluate(async () => {
      await document.fonts.ready;
      await Promise.all([...document.images].filter((img) => img.closest("main")).map((img) => img.decode()));
    });
    const image = await page.locator("main").getAttribute("data-image");
    const png = await page.locator("[data-share-card]").screenshot({ animations: "disabled" });

    let quality = 88;
    let jpg;
    do {
      jpg = await sharp(png).resize(1200, 630).jpeg({ quality, mozjpeg: true, chromaSubsampling: "4:4:4" }).toBuffer();
      quality -= 4;
    } while (jpg.length > MAX_BYTES && quality >= 60);
    if (jpg.length > MAX_BYTES) throw new Error(`${card} is still ${Math.round(jpg.length / 1024)} KB`);

    const file = path.join("public", image);
    await mkdir(path.dirname(file), { recursive: true });
    await writeFile(file, jpg);
    console.log(`${file}  ${Math.round(jpg.length / 1024)} KB`);
  }
} finally {
  await browser.close();
}
