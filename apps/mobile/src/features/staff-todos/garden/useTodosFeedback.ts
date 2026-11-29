// Garden feedback for staff To-Dos: pull to refresh + Retry, tick toasts that
// name the person with Undo, create / save / delete toasts, and the long-press
// action menu. Only reacts to the { ok } results useStaffTodos returns.
import { haptic, useRefreshFeedback } from "@/components/garden";
import { useCallback, useEffect, useRef } from "react";
import { joinNames } from "../todoPeople";
import type { Todo } from "../todoUtils";
import type { PersonFilter, StaffTodos, TodoDraft } from "../useStaffTodos";

const RETRY_MSG = "Check your connection and try again.";
const UNDO_MS = 5000;

function short(title: string) {
  return title.length > 40 ? `${title.slice(0, 39)}…` : title;
}

export function useTodosFeedback(t: StaffTodos) {
  const { toast, refreshing, retrying, refresh, retry } = useRefreshFeedback(t.reload, t.retry);

  // Toast actions outlive the render that made them, so they call the latest
  // handlers through a ref (updated in an effect, never during render).
  const latest = useRef(t);
  useEffect(() => {
    latest.current = t;
  });

  const selectPerson = useCallback(
    (id: PersonFilter) => {
      if (id !== t.selectedId) haptic.select();
      t.select(id);
    },
    [t],
  );

  const toggle = useCallback(
    async (todo: Todo) => {
      haptic.select();
      const r = await t.toggleDone(todo);
      if (r.skipped) return;
      if (!r.ok) {
        toast.show({
          tone: "error",
          title: "Couldn't update to-do",
          message: RETRY_MSG,
          action: { label: "Retry", onPress: () => void latest.current.toggleDone(todo) },
        });
        return;
      }
      if (r.done) {
        const who = t.userName(todo.assigneeId);
        toast.show({
          tone: "success",
          title: `Done · ${short(todo.title)}`,
          message: who && todo.assigneeId !== t.userId ? `Checked off for ${who}` : undefined,
          duration: UNDO_MS,
          action: {
            label: "Undo",
            onPress: () => {
              void (async () => {
                const current = latest.current.todos.find((x) => x.id === todo.id);
                if (!current?.completedAt) return;
                const u = await latest.current.toggleDone(current);
                if (!u.ok && !u.skipped) {
                  toast.show({ tone: "error", title: "Couldn't undo", message: RETRY_MSG });
                }
              })();
            },
          },
        });
      }
    },
    [t, toast],
  );

  /** "you" for the signed-in person, otherwise their first name. */
  const nameOrYou = useCallback((id: string) => (id === t.userId ? "you" : t.userName(id)), [t]);

  /** "Added to your list" / "Added for you, Joy & Edith" / "Added for everyone". */
  const addedTitle = useCallback(
    (ids: string[]) => {
      if (ids.length === 1 && ids[0] === t.userId) return "Added to your list";
      if (ids.length === t.people.length && ids.length > 2) return "Added for everyone";
      // "you" first reads more naturally than in the middle of the list.
      const ordered = [...ids].sort((a, b) => (a === t.userId ? -1 : b === t.userId ? 1 : 0));
      return `Added for ${joinNames(ordered.map(nameOrYou))}`;
    },
    [t, nameOrYou],
  );

  /** Resolves true when saved, so the sheet can morph to ✓ and close. */
  const create = useCallback(
    async (draft: TodoDraft): Promise<boolean> => {
      const r = await t.create(draft);
      if (!r.ok) {
        toast.show({
          tone: "error",
          title: "Couldn't add to-do",
          message: r.error && !r.error.includes("fetch") ? r.error : RETRY_MSG,
        });
        return false;
      }
      toast.show({ tone: "success", title: addedTitle(draft.assigneeIds), message: short(draft.title.trim()) });
      return true;
    },
    [t, toast, addedTitle],
  );

  const save = useCallback(
    async (todo: Todo, draft: TodoDraft, shownAssigneeIds: string[]): Promise<boolean> => {
      const r = await t.update(todo, draft, shownAssigneeIds);
      if (!r.ok) {
        toast.show({ tone: "error", title: "Couldn't save changes", message: RETRY_MSG });
        return false;
      }
      toast.show({ tone: "success", title: "Changes saved", message: short(draft.title.trim()) });
      return true;
    },
    [t, toast],
  );

  const remove = useCallback(
    async (todo: Todo, scope: "mine" | "batch") => {
      haptic.press();
      const r = await t.remove(todo, scope);
      if (!r.ok || !r.ids) {
        toast.show({
          tone: "error",
          title: "Couldn't delete to-do",
          message: RETRY_MSG,
          action: { label: "Retry", onPress: () => void latest.current.remove(todo, scope) },
        });
        return;
      }
      const ids = r.ids;
      const who = scope === "batch" && ids.length > 1 ? `for ${ids.length} people` : `for ${nameOrYou(todo.assigneeId)}`;
      toast.show({
        tone: "info",
        title: `Deleted ${who}`,
        message: short(todo.title),
        duration: UNDO_MS,
        action: {
          label: "Undo",
          onPress: () => {
            void (async () => {
              const u = await latest.current.restore(ids);
              if (u.ok) toast.show({ tone: "success", title: "To-do restored", duration: 1800 });
              else toast.show({ tone: "error", title: "Couldn't undo", message: RETRY_MSG });
            })();
          },
        },
      });
    },
    [t, toast, nameOrYou],
  );

  const openNew = useCallback(
    (presetIds?: string[]) => {
      haptic.tap();
      t.openNew(presetIds);
    },
    [t],
  );

  const openTodo = useCallback(
    async (todo: Todo) => {
      const r = await t.openTodo(todo);
      if (!r.ok) {
        toast.show({ tone: "error", title: "Couldn't open to-do", message: RETRY_MSG });
      }
    },
    [t, toast],
  );

  const openActions = useCallback(
    (todo: Todo) => {
      if (!t.canEdit(todo)) {
        void openTodo(todo);
        return;
      }
      haptic.press();
      const siblings = t.siblingsOf(todo);
      const who = nameOrYou(todo.assigneeId);
      t.actionsRef.current?.present({
        title: todo.title,
        subtitle: siblings.length ? `Assigned to ${siblings.length + 1} people` : todo.assigneeId === t.userId ? "On your list" : `For ${who}`,
        actions: [
          { label: "Edit", icon: "create-outline", onPress: () => void openTodo(todo) },
          {
            label: todo.completedAt ? "Mark as not done" : "Mark as done",
            icon: todo.completedAt ? "ellipse-outline" : "checkmark-circle-outline",
            onPress: () => void toggle(todo),
          },
          {
            label: siblings.length ? `Delete for ${who}` : "Delete",
            icon: "trash-outline",
            destructive: true,
            onPress: () => void remove(todo, "mine"),
          },
          ...(siblings.length
            ? [
                {
                  label: "Delete for everyone",
                  hint: `Removes it from all ${siblings.length + 1} lists`,
                  icon: "trash-bin-outline" as const,
                  destructive: true,
                  onPress: () => void remove(todo, "batch"),
                },
              ]
            : []),
        ],
      });
    },
    [t, toggle, remove, nameOrYou, openTodo],
  );

  return {
    refreshing,
    retrying,
    refresh,
    retry,
    selectPerson,
    toggle,
    create,
    save,
    remove,
    openNew,
    openTodo,
    openActions,
  };
}

export type TodosFeedback = ReturnType<typeof useTodosFeedback>;
