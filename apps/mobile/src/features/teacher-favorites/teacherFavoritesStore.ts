// Teacher favorites data, shared by the Home sections (parent + staff), the
// Teacher Favorites screen and the staff editor. One module-level value so a
// save shows everywhere at once; loads share one in-flight request.
import { notifyError } from "@/lib/discord";
import { supabase } from "@/lib/supabase";
import { useEffect, useSyncExternalStore } from "react";
import type { FavoriteLists, TeacherFavorites } from "./teacherFavorites";

type State = {
  teachers: TeacherFavorites[];
  /** True until the first load settles. */
  loading: boolean;
  /** The first load failed (a failed refresh keeps the old data instead). */
  error: boolean;
  loaded: boolean;
};

let state: State = { teachers: [], loading: true, error: false, loaded: false };
let inflight: Promise<boolean> | null = null;
const listeners = new Set<() => void>();

function subscribe(fn: () => void) {
  listeners.add(fn);
  return () => {
    listeners.delete(fn);
  };
}

const getSnapshot = () => state;

function setState(patch: Partial<State>) {
  state = { ...state, ...patch };
  for (const fn of listeners) fn();
}

type FavoritesRow = { user_id: string; favorites: FavoriteLists | null; wish: string | null };
type UserRow = { id: string; full_name: string | null; profile_image_url: string | null };

/** Load (or refresh) every teacher's favorites. Resolves true on success. */
export function loadTeacherFavorites(): Promise<boolean> {
  if (inflight) return inflight;
  if (!state.loaded && (state.error || !state.loading)) setState({ loading: true, error: false });
  inflight = (async () => {
    try {
      const { data, error } = await supabase
        .schema("teachers")
        .from("teacher_favorites")
        .select("user_id, favorites, wish")
        .order("sort_order");
      if (error) throw error;
      const rows = (data ?? []) as FavoritesRow[];

      const users = new Map<string, UserRow>();
      if (rows.length > 0) {
        const res = await supabase
          .schema("admin")
          .from("users")
          .select("id, full_name, profile_image_url")
          .in(
            "id",
            rows.map((r) => r.user_id),
          );
        if (res.error) throw res.error;
        for (const u of (res.data ?? []) as UserRow[]) users.set(u.id, u);
      }

      const teachers: TeacherFavorites[] = [];
      for (const r of rows) {
        const u = users.get(r.user_id);
        if (!u?.full_name) continue;
        teachers.push({
          userId: r.user_id,
          fullName: u.full_name,
          photoUrl: u.profile_image_url,
          favorites: r.favorites ?? {},
          wish: r.wish?.trim() || undefined,
        });
      }
      setState({ teachers, loading: false, error: false, loaded: true });
      return true;
    } catch (e) {
      void notifyError("teacher-favorites-load", e);
      setState({ loading: false, error: !state.loaded });
      return false;
    } finally {
      inflight = null;
    }
  })();
  return inflight;
}

/** Shared favorites. Loads on first use; `reload()` refreshes without skeletons. */
export function useTeacherFavoritesData() {
  const snap = useSyncExternalStore(subscribe, getSnapshot, getSnapshot);
  useEffect(() => {
    if (!state.loaded) void loadTeacherFavorites();
  }, []);
  return { ...snap, reload: loadTeacherFavorites };
}

export type SaveFavoritesResult = { ok: true } | { ok: false; error: string };

/**
 * Save one teacher's answers. RLS lets a teacher update their own row and a
 * super admin any row; a blocked update changes 0 rows without an error, so
 * the count is checked.
 */
export async function saveTeacherFavorites(
  userId: string,
  input: { favorites: FavoriteLists; wish: string | null },
): Promise<SaveFavoritesResult> {
  try {
    const { error, count } = await supabase
      .schema("teachers")
      .from("teacher_favorites")
      .update({ favorites: input.favorites, wish: input.wish }, { count: "exact" })
      .eq("user_id", userId);
    if (error) throw error;
    if (count !== 1) throw new Error("You can't edit these favorites.");
    setState({
      teachers: state.teachers.map((t) =>
        t.userId === userId ? { ...t, favorites: input.favorites, wish: input.wish ?? undefined } : t,
      ),
    });
    return { ok: true };
  } catch (e) {
    void notifyError("teacher-favorites-save", e);
    return { ok: false, error: e instanceof Error ? e.message : "Something went wrong." };
  }
}
