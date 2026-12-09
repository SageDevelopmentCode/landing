import { createAdminClient } from "@/app/lib/supabase-server";

/** Who posted a calendar event. Bulk-loaded school events have none. */
export type CalendarEventAuthor = {
  name: string;
  imageUrl: string | null;
  /** True only for parent accounts; staff who are also parents count as staff. */
  isParent: boolean;
};

/**
 * Adds `author` to each event from its `created_by`. The author is extra detail, so a
 * failed lookup leaves it null instead of failing the page.
 */
export async function withEventAuthors<T extends { created_by: string | null }>(
  events: T[],
): Promise<(T & { author: CalendarEventAuthor | null })[]> {
  const ids = [...new Set(events.flatMap((e) => (e.created_by ? [e.created_by] : [])))];
  const authors = new Map<string, CalendarEventAuthor>();

  if (ids.length > 0) {
    const { data, error } = await createAdminClient()
      .schema("admin")
      .from("users")
      .select("id, full_name, role, profile_image_url")
      .in("id", ids);
    if (error) console.error("withEventAuthors:", error);
    for (const u of data ?? []) {
      const name = u.full_name?.trim();
      if (name) authors.set(u.id, { name, imageUrl: u.profile_image_url ?? null, isParent: u.role === "parent" });
    }
  }

  return events.map((e) => ({ ...e, author: (e.created_by && authors.get(e.created_by)) || null }));
}
