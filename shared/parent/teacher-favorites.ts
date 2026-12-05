// Teacher favorites: the questions from the teachers' "favorite things" form and
// helpers for the web parent Home "Teacher Favorites" section + sheet. The
// answers live in teachers.teacher_favorites (app/lib/get-teacher-favorites.ts);
// staff edit them in the mobile app.
// Keep in sync with apps/mobile/src/features/teacher-favorites/teacherFavorites.ts
// (the mobile app keeps its own copy; it can't import repo-root shared/).

/** Mirrors the mobile GardenTint names used by the categories. */
export type FavoriteTint = "coral" | "butter" | "peach" | "lav" | "sky" | "mint" | "sage";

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

export type FavoriteCategory = {
  key: string;
  emoji: string;
  label: string;
  tint: FavoriteTint;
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

export function findTeacherFavorites(teachers: TeacherFavorites[], fullName: string | null | undefined) {
  if (!fullName) return undefined;
  const n = fullName.trim().toLowerCase();
  return teachers.find((t) => t.fullName.toLowerCase() === n);
}

export function firstNameOf(fullName: string) {
  return fullName.trim().split(/\s+/)[0] ?? fullName;
}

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

/** Home card teaser: first drink, else restaurant, else sweet treat. */
export function favoritesTeaser(t: TeacherFavorites): string | null {
  const drink = cleanFavorites(t.favorites.drink)[0];
  if (drink) return `☕ ${drink}`;
  const food = cleanFavorites(t.favorites.food)[0];
  if (food) return `🍜 ${food}`;
  const sweet = cleanFavorites(t.favorites.sweet)[0];
  return sweet ? `🍫 ${sweet}` : null;
}

export const TEACHER_FAVORITES_SEEN_KEY = "sagefield.teacherFavorites.seen.v1";
