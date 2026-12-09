// Who posted each calendar event, keyed by event id. Loads after the events
// are on screen: authors are extra detail, so a failed lookup just leaves them
// out and is tried again the next time the events change.
import { notifyError } from "@/lib/discord";
import { supabase } from "@/lib/supabase";
import { useEffect, useMemo, useRef, useState } from "react";

const ERROR_TAG = "calendar-event-authors";

export type EventAuthor = {
  id: string;
  name: string;
  imageUrl: string | null;
  /** True only for parent accounts; staff who are also parents count as staff. */
  isParent: boolean;
};

/** `created_by` is undefined when the source doesn't return it (the Home RPC). */
type AuthoredEvent = { id: string; created_by?: string | null };

/** Pass a stable array (state or useMemo). Bulk-loaded school events have no author. */
export function useEventAuthors(events: AuthoredEvent[]): Record<string, EventAuthor | undefined> {
  /** Event id → author id, for events that came without `created_by`. */
  const [creators, setCreators] = useState<Record<string, string | null>>({});
  const [users, setUsers] = useState<Record<string, EventAuthor>>({});
  // Ids already asked for, so overlapping loads don't repeat each other.
  const askedEvents = useRef(new Set<string>());
  const askedUsers = useRef(new Set<string>());

  useEffect(() => {
    const asked = askedEvents.current;
    const ids = events.filter((e) => e.created_by === undefined && !asked.has(e.id)).map((e) => e.id);
    if (ids.length === 0) return;
    ids.forEach((id) => asked.add(id));
    void (async () => {
      const { data, error } = await supabase
        .schema("calendar")
        .from("events")
        .select("id, created_by")
        .in("id", ids);
      if (error) {
        ids.forEach((id) => asked.delete(id));
        void notifyError(ERROR_TAG, error);
        return;
      }
      setCreators((prev) => ({
        ...prev,
        ...Object.fromEntries((data ?? []).map((e) => [e.id, e.created_by])),
      }));
    })();
  }, [events]);

  useEffect(() => {
    const asked = askedUsers.current;
    const ids = new Set<string>();
    for (const e of events) {
      const id = e.created_by ?? creators[e.id];
      if (id && !asked.has(id)) ids.add(id);
    }
    if (ids.size === 0) return;
    ids.forEach((id) => asked.add(id));
    void (async () => {
      const { data, error } = await supabase
        .schema("admin")
        .from("users")
        .select("id, full_name, role, profile_image_url")
        .in("id", [...ids]);
      if (error) {
        ids.forEach((id) => asked.delete(id));
        void notifyError(ERROR_TAG, error);
        return;
      }
      const found: Record<string, EventAuthor> = {};
      for (const u of data ?? []) {
        const name = u.full_name?.trim();
        if (name) {
          found[u.id] = { id: u.id, name, imageUrl: u.profile_image_url ?? null, isParent: u.role === "parent" };
        }
      }
      setUsers((prev) => ({ ...prev, ...found }));
    })();
  }, [events, creators]);

  return useMemo(() => {
    const byEvent: Record<string, EventAuthor | undefined> = {};
    for (const e of events) {
      const id = e.created_by ?? creators[e.id];
      if (id) byEvent[e.id] = users[id];
    }
    return byEvent;
  }, [events, creators, users]);
}
