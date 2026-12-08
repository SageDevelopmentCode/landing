/** Content and shared state for the "Santa's Workshop Adventures" Field Friday page. */

export const EVENT = {
  title: "Santa’s Workshop Adventures",
  tag: "Field Day",
  shortDate: "Dec 11",
  longDate: "Dec 11, 2026",
  weekdayDate: "Friday, Dec 11",
  ordinalDate: "Friday, December 11th",
  dropOff: "8:30 AM",
  pickUp: "1:30 PM",
  ages: "4–11",
} as const;

// ─── Workshop palette (layered on top of the Garden tokens) ──────────────────

export const SW = {
  berry: "#C8283C",
  berryDeep: "#8E1628",
  pink: "#FFD3D9",
  pine: "#1F6B4F",
  night: "#123C31",
  nightDeep: "#0B2A22",
  gold: "#F7C653",
  ginger: "#C98148",
  wood: "#7A4A2C",
  snow: "#F3F9F8",
} as const;

/** Solid section backgrounds, so the dividers can match them exactly. */
export const BG = {
  night: "#123C31",
  snow: "#F3F9F8",
  blush: "#FFEDEE",
  berry: "#971B2F",
  mint: "#E3F1E8",
  ginger: "#FBE6CF",
  cream: "#fff8ef",
} as const;

// ─── Gingerbread buddy ───────────────────────────────────────────────────────

export type Felt = { id: string; name: string; felt: string; edge: string; icing: string; accent: string };

export const FELTS: Felt[] = [
  { id: "ginger", name: "Gingerbread", felt: "#C98148", edge: "#95572A", icing: "#FFF8EF", accent: "#C8283C" },
  { id: "cocoa", name: "Hot cocoa", felt: "#85512F", edge: "#57321A", icing: "#FFE9D2", accent: "#F7C653" },
  { id: "peppermint", name: "Peppermint", felt: "#FFB9C3", edge: "#DE6E80", icing: "#FFFFFF", accent: "#C8283C" },
  { id: "evergreen", name: "Evergreen", felt: "#5FAE84", edge: "#2C7552", icing: "#FFFFFF", accent: "#C8283C" },
  { id: "icicle", name: "Icicle", felt: "#A9D6EE", edge: "#5E9FC4", icing: "#FFFFFF", accent: "#7257B0" },
];

export type OutfitId = "none" | "hat" | "scarf" | "earmuffs" | "bowtie";

export const OUTFITS: { id: OutfitId; name: string; emoji: string }[] = [
  { id: "hat", name: "Santa hat", emoji: "🎅🏽" },
  { id: "scarf", name: "Cozy scarf", emoji: "🧣" },
  { id: "earmuffs", name: "Earmuffs", emoji: "❄️" },
  { id: "bowtie", name: "Bow tie", emoji: "🎀" },
  { id: "none", name: "Just me", emoji: "🍪" },
];

export type BuddyChoice = { feltIndex: number; outfit: OutfitId };

export const DEFAULT_BUDDY: BuddyChoice = { feltIndex: 0, outfit: "hat" };

export const feltFor = (index: number) => FELTS[((index % FELTS.length) + FELTS.length) % FELTS.length];

const BUDDY_STORAGE_KEY = "friday-gingerbread-buddy";

/** Remembers the buddy through the Stripe redirect so it can greet you on the success page. */
export function saveBuddyChoice(buddy: BuddyChoice) {
  try {
    sessionStorage.setItem(BUDDY_STORAGE_KEY, JSON.stringify(buddy));
  } catch {
    // Storage can be blocked; the success page falls back to the default buddy.
  }
}

export function loadBuddyChoice(): BuddyChoice {
  try {
    const saved = JSON.parse(sessionStorage.getItem(BUDDY_STORAGE_KEY) ?? "null");
    const outfit = OUTFITS.find((o) => o.id === saved?.outfit)?.id;
    if (Number.isInteger(saved?.feltIndex) && outfit) return { feltIndex: saved.feltIndex, outfit };
  } catch {
    // Fall through to the default buddy.
  }
  return DEFAULT_BUDDY;
}

// ─── Crafts ──────────────────────────────────────────────────────────────────

export type CraftId = "slime" | "ornament" | "gingerbread";

export const CRAFTS: { id: CraftId; title: string; station: string; desc: string; color: string; tint: string }[] = [
  {
    id: "slime",
    title: "Peppermint slime",
    station: "The Swirl Lab",
    desc: "Mix, stretch, and swirl red-and-white peppermint slime.",
    color: SW.berry,
    tint: "#FFDDE1",
  },
  {
    id: "ornament",
    title: "Ornament painting",
    station: "The Paint Bench",
    desc: "Paint a one-of-a-kind ornament.",
    color: SW.pine,
    tint: "#D6EEDF",
  },
  {
    id: "gingerbread",
    title: "Felt gingerbread men",
    station: "The Stitch Nook",
    desc: "Make a felt gingerbread man with a personality all its own.",
    color: "#A65F2B",
    tint: "#FBE3C6",
  },
];

/** Mid-sentence list of the day's crafts. */
export const CRAFT_LIST = "peppermint slime, ornament painting, and felt gingerbread men";

// ─── Photos and place ────────────────────────────────────────────────────────

/** Making-things photos from recent weeks (faces already covered). */
export const PHOTOS: { src: string; alt: string }[] = [
  { src: "school_week_eleven/61B5F293-E511-4D59-9E3E-9B91175A283F.JPG", alt: "A decorated gingerbread-style house made at Sage Field" },
  { src: "school_week_twelve/4C91BE96-1DAA-442A-9D31-D18B017CBACC.JPG", alt: "Students painting together at a table" },
  { src: "school_week_eleven/2D1BA87C-3BA1-4596-857A-D62FFFD3AEF6.JPG", alt: "Students watching a purple foaming volcano experiment" },
  { src: "school_week_thirteen/9699E3DD-9F06-482A-8ABB-A3F7BED974E2.JPG", alt: "A student coloring on the floor" },
  { src: "school_week_eleven/D210D1F5-2433-42D7-B9CD-13A91277D0B0.JPG", alt: "A student drawing with pastels and pencils" },
  { src: "school_week_thirteen/36BBB44C-D2E2-4DA8-86BF-C299960DE9A4.JPG", alt: "Students mixing batter in a big bowl" },
  { src: "school_week_thirteen/735709B9-E1D0-451A-BE1C-099E5D87FA99.JPG", alt: "Students painting at an outdoor table" },
  { src: "school_week_eleven/E85EDE1E-ADFE-4F0D-861C-1427EB58E8AB.JPG", alt: "Colorful modeling dough letters on a table" },
  { src: "school_week_thirteen/6ED75E80-4CB9-436E-AD21-71FE4E6AD500.JPG", alt: "A student making moon art with chalk" },
  { src: "school_week_thirteen/E5B6CB15-19C7-489F-AE73-C389EFECD17A.JPG", alt: "Cookie dough rolled and ready to bake" },
].map((photo) => ({ ...photo, src: `/assets/highlights/${photo.src}` }));

export const MAPS_URL =
  "https://www.google.com/maps/search/?api=1&query=2760+Gattis+School+Rd%2C+Round+Rock+TX";
export const ADDRESS = "2760 Gattis School Rd, Round Rock TX";

/** Snow-and-peppermint confetti for celebrations. */
export async function snowConfetti(origin: { x?: number; y: number } = { y: 0.6 }) {
  if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
  const { default: confetti } = await import("canvas-confetti");
  void confetti({
    particleCount: 140,
    spread: 115,
    origin,
    colors: ["#FFFFFF", SW.pink, SW.berry, SW.gold, "#5FAE84", "#CFE6FB"],
  });
}
