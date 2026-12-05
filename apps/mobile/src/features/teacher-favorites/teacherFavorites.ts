// Teacher favorites: the questions from the teachers' "favorite things" form and
// helpers for showing the answers. The answers live in teachers.teacher_favorites
// (loaded by teacherFavoritesStore.ts); staff edit their own from the staff app.
// Keep the questions in sync with shared/parent/teacher-favorites.ts (web parent
// Home) and the shape check in supabase/migrations/20261205120000_teacher_favorites.sql.
import type { GardenTint } from "@/components/garden";
import AsyncStorage from "@react-native-async-storage/async-storage";

export type FavoriteListKey =
  | "drink"
  | "food"
  | "sweet"
  | "snack"
  | "shop"
  | "colors"
  | "scents"
  | "flowers"
  | "hobbies"
  | "giftCards"
  | "noThanks";

export type FavoriteLists = Partial<Record<FavoriteListKey, string[]>>;

export type TeacherFavorites = {
  userId: string;
  fullName: string;
  photoUrl: string | null;
  favorites: FavoriteLists;
  /** "Is there anything you've been wanting lately or something that would make your day?" */
  wish?: string;
};

/** Limits enforced by the database check too. */
export const FAVORITE_LIMITS = { items: 12, itemLength: 80, wishLength: 500 } as const;

export type FavoriteCategory = {
  key: string;
  emoji: string;
  label: string;
  tint: GardenTint;
  /** Lists shown in this card; more than one renders as labelled sub-rows. */
  rows: { key: FavoriteListKey; label?: string }[];
};

/** Display order of the favorite cards. "No thanks" and the wish render separately. */
export const FAVORITE_CATEGORIES: FavoriteCategory[] = [
  { key: "drink", emoji: "☕", label: "Coffee & drinks", tint: "butter", rows: [{ key: "drink" }] },
  { key: "food", emoji: "🍜", label: "Restaurants", tint: "peach", rows: [{ key: "food" }] },
  { key: "sweet", emoji: "🍫", label: "Sweet treats", tint: "lav", rows: [{ key: "sweet" }] },
  { key: "snack", emoji: "🥨", label: "Snacks", tint: "butter", rows: [{ key: "snack" }] },
  { key: "shop", emoji: "🛍️", label: "Places to shop", tint: "sky", rows: [{ key: "shop" }] },
  {
    key: "vibes",
    emoji: "🌸",
    label: "Colors, scents & flowers",
    tint: "mint",
    rows: [
      { key: "colors", label: "Colors" },
      { key: "scents", label: "Scents" },
      { key: "flowers", label: "Flowers" },
    ],
  },
  { key: "hobbies", emoji: "🥾", label: "Outside of school", tint: "sage", rows: [{ key: "hobbies" }] },
  { key: "giftCards", emoji: "🎁", label: "Gift cards", tint: "lav", rows: [{ key: "giftCards" }] },
];

/** Placeholder for each list's "add" field in the editor. */
export const ADD_PLACEHOLDERS: Record<FavoriteListKey, string> = {
  drink: "Add a drink…",
  food: "Add a restaurant…",
  sweet: "Add a sweet treat…",
  snack: "Add a snack…",
  shop: "Add a store…",
  colors: "Add a color…",
  scents: "Add a scent…",
  flowers: "Add a flower…",
  hobbies: "Add something you love doing…",
  giftCards: "Add a gift card…",
  noThanks: "Add something you have enough of…",
};

/** Every list a card shows (excludes "no thanks", which is optional by nature). */
export const ANSWER_KEYS: FavoriteListKey[] = FAVORITE_CATEGORIES.flatMap((c) => c.rows.map((r) => r.key));

/** Non-empty answers only; "None" means the teacher skipped it. */
export function cleanFavorites(list: string[] | undefined): string[] {
  return (list ?? []).filter((v) => v.trim() && v.trim().toLowerCase() !== "none");
}

/** Categories with at least one answer for this teacher, rows filtered to answered lists. */
export function visibleFavoriteCategories(t: TeacherFavorites) {
  return FAVORITE_CATEGORIES.map((c) => ({
    ...c,
    rows: c.rows
      .map((r) => ({ ...r, items: cleanFavorites(t.favorites[r.key]) }))
      .filter((r) => r.items.length > 0),
  })).filter((c) => c.rows.length > 0);
}

export type VisibleCategory = ReturnType<typeof visibleFavoriteCategories>[number];

/** Questions still unanswered: every card list plus the wish. */
export function blankQuestionCount(t: TeacherFavorites): number {
  const lists = ANSWER_KEYS.filter((k) => cleanFavorites(t.favorites[k]).length === 0).length;
  return lists + (t.wish?.trim() ? 0 : 1);
}

/** Home card teaser: first drink, else restaurant, else sweet treat. */
export function favoritesTeaser(t: TeacherFavorites): string | null {
  const drink = cleanFavorites(t.favorites.drink)[0];
  if (drink) return `☕ ${drink}`;
  const food = cleanFavorites(t.favorites.food)[0];
  if (food) return `🍜 ${food}`;
  const sweet = cleanFavorites(t.favorites.sweet)[0];
  return sweet ? `🍫 ${sweet}` : null;
}

export function findTeacherFavorites(teachers: TeacherFavorites[], fullName: string | null | undefined) {
  if (!fullName) return undefined;
  const n = fullName.trim().toLowerCase();
  return teachers.find((t) => t.fullName.toLowerCase() === n);
}

export function firstNameOf(fullName: string) {
  return fullName.trim().split(/\s+/)[0] ?? fullName;
}

// ── "Seen" flag for the Home next step ───────────────────────────────────────
export const TEACHER_FAVORITES_SEEN_KEY = "sagefield.teacherFavorites.seen.v1";

export async function readTeacherFavoritesSeen(): Promise<boolean> {
  try {
    return (await AsyncStorage.getItem(TEACHER_FAVORITES_SEEN_KEY)) === "1";
  } catch {
    return false;
  }
}

export async function markTeacherFavoritesSeen(): Promise<void> {
  try {
    await AsyncStorage.setItem(TEACHER_FAVORITES_SEEN_KEY, "1");
  } catch {
    // Non-critical: the step just shows again next time.
  }
}
