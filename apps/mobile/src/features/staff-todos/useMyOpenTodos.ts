// Open to-dos assigned to the signed-in staff member, for the To-Dos tab badge.
// - One module-level value, shared by the tab bar and the To-Dos screen.
// - The tab bar counts with a head query on mount, when the app returns to the
//   foreground, and when the To-Dos tab gains focus (`refresh()`).
// - The To-Dos screen publishes its own in-memory count after every load and
//   write (`publishMyOpenTodos`), so ticks and adds move the badge instantly.
import { useCallback, useEffect, useRef, useSyncExternalStore } from "react";
import { AppState } from "react-native";
import { notifyError } from "@/lib/discord";
import { supabase } from "@/lib/supabase";

let count = 0;
const listeners = new Set<() => void>();

function subscribe(fn: () => void) {
  listeners.add(fn);
  return () => {
    listeners.delete(fn);
  };
}

const getSnapshot = () => count;

/** Set the badge (called by useStaffTodos with the screen's own count). */
export function publishMyOpenTodos(n: number) {
  if (n === count) return;
  count = n;
  for (const fn of listeners) fn();
}

export function useMyOpenTodos(userId: string | null) {
  const value = useSyncExternalStore(subscribe, getSnapshot, getSnapshot);
  const reqId = useRef(0);

  const refresh = useCallback(async () => {
    if (!userId) {
      publishMyOpenTodos(0);
      return;
    }
    const seq = ++reqId.current;
    try {
      const { count: n, error } = await supabase
        .schema("teachers")
        .from("staff_todos")
        .select("id", { count: "exact", head: true })
        .eq("assignee_id", userId)
        .eq("is_deleted", false)
        .is("completed_at", null);
      if (error) throw error;
      if (seq === reqId.current) publishMyOpenTodos(n ?? 0);
    } catch (e) {
      void notifyError("staff-todos-badge", e);
    }
  }, [userId]);

  useEffect(() => {
    void refresh();
    const sub = AppState.addEventListener("change", (s) => {
      if (s === "active") void refresh();
    });
    return () => sub.remove();
  }, [refresh]);

  return { count: value, refresh };
}
