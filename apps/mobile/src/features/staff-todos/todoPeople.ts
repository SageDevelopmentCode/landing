// The people who have a to-do list, in the order their chips appear.
// Each name is matched to an admin.users account (teacher / super admin) by
// first + last name, so a middle name or extra spaces don't break the match.

export const TODO_PEOPLE = [
  "Joy Paige",
  "Zelinda Melo",
  "Julius Cecilia",
  "Edith DeLuna",
  "Sabrina Obnamia",
] as const;

export type StaffUserRow = {
  id: string;
  full_name: string | null;
  profile_image_url: string | null;
  role: string | null;
};

export type TodoPerson = {
  id: string;
  name: string;
  firstName: string;
  photoUrl: string | null;
  /** Can be given private to-dos. */
  isSuperAdmin: boolean;
};

/** "  Julius  S. Cecilia " → "julius cecilia" (first + last word, lowercased). */
export function nameKey(name: string | null | undefined): string {
  const parts = (name ?? "")
    .normalize("NFKD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .split(/\s+/)
    .filter(Boolean);
  if (parts.length === 0) return "";
  return parts.length === 1 ? parts[0] : `${parts[0]} ${parts[parts.length - 1]}`;
}

/** Match the fixed list to user rows. Returns the people found plus any names that didn't match. */
export function matchTodoPeople(rows: StaffUserRow[]): { people: TodoPerson[]; missing: string[] } {
  const byKey = new Map<string, StaffUserRow>();
  for (const r of rows) {
    const k = nameKey(r.full_name);
    // Prefer the first account per name; duplicates are unexpected.
    if (k && !byKey.has(k)) byKey.set(k, r);
  }
  const people: TodoPerson[] = [];
  const missing: string[] = [];
  for (const name of TODO_PEOPLE) {
    const row = byKey.get(nameKey(name));
    if (!row) {
      missing.push(name);
      continue;
    }
    people.push({
      id: row.id,
      name,
      firstName: name.split(" ")[0],
      photoUrl: row.profile_image_url ?? null,
      isSuperAdmin: row.role === "super_admin",
    });
  }
  return { people, missing };
}

/** "Joy", "Joy & Edith", "Joy, Edith & Sabrina". */
export function joinNames(names: string[]): string {
  if (names.length <= 1) return names[0] ?? "";
  return `${names.slice(0, -1).join(", ")} & ${names[names.length - 1]}`;
}
