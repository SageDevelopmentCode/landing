// Draft + save for the staff "Edit favorites" screen. Every question shows,
// answered or not, so a teacher can fill in what they skipped. Text still
// sitting in an "add" field is included on Save so nothing typed is lost.
// A list that is already full stops the save instead of dropping that text.
import { useStaffRole } from "@/features/staff-shared/useStaffRole";
import { useCallback, useEffect, useMemo, useState } from "react";
import {
  FAVORITE_LIMITS,
  cleanFavorites,
  type FavoriteListKey,
  type FavoriteLists,
  type TeacherFavorites,
} from "./teacherFavorites";
import { saveTeacherFavorites, useTeacherFavoritesData } from "./teacherFavoritesStore";

const LIST_KEYS: FavoriteListKey[] = [
  "drink",
  "food",
  "sweet",
  "snack",
  "shop",
  "colors",
  "scents",
  "flowers",
  "hobbies",
  "giftCards",
  "noThanks",
];

type Lists = Record<FavoriteListKey, string[]>;
type Draft = { lists: Lists; wish: string };
export type AddResult = "added" | "empty" | "duplicate" | "full";

export type SaveDraftResult =
  | { ok: true }
  | { ok: false; reason: "full"; keys: FavoriteListKey[] }
  | { ok: false; reason: "error"; error: string };

function toDraft(t: TeacherFavorites): Draft {
  const lists = {} as Lists;
  for (const k of LIST_KEYS) lists[k] = cleanFavorites(t.favorites[k]).map((v) => v.trim());
  return { lists, wish: t.wish?.trim() ?? "" };
}

const tidy = (text: string) => text.replace(/\s+/g, " ").trim().slice(0, FAVORITE_LIMITS.itemLength);

function withItem(list: string[], text: string): { list: string[]; result: AddResult } {
  const v = tidy(text);
  if (!v) return { list, result: "empty" };
  if (list.some((x) => x.toLowerCase() === v.toLowerCase())) return { list, result: "duplicate" };
  if (list.length >= FAVORITE_LIMITS.items) return { list, result: "full" };
  return { list: [...list, v], result: "added" };
}

function sameDraft(a: Draft, b: Draft) {
  return a.wish.trim() === b.wish.trim() && LIST_KEYS.every((k) => a.lists[k].join("\n") === b.lists[k].join("\n"));
}

export function useTeacherFavoritesEditor(userId: string | undefined) {
  const { teachers, loading, error, reload } = useTeacherFavoritesData();
  const { userId: me, isSuperAdmin } = useStaffRole();
  const teacher = teachers.find((t) => t.userId === userId);
  const canEdit = !!teacher && !!me && (teacher.userId === me || isSuperAdmin);

  const [draft, setDraft] = useState<Draft | null>(null);
  const [pending, setPendingState] = useState<Partial<Record<FavoriteListKey, string>>>({});
  const [saving, setSaving] = useState(false);

  // Start the draft once the teacher's answers are available (never reset it after).
  useEffect(() => {
    if (teacher && !draft) setDraft(toDraft(teacher));
  }, [teacher, draft]);

  const original = useMemo(() => (teacher ? toDraft(teacher) : null), [teacher]);
  const hasPending = LIST_KEYS.some((k) => !!pending[k]?.trim());
  const dirty = !!draft && !!original && (hasPending || !sameDraft(draft, original));

  const setPending = useCallback((key: FavoriteListKey, text: string) => {
    setPendingState((p) => ({ ...p, [key]: text }));
  }, []);

  /**
   * Add the text in a list's field as a chip. Pass the field's own text when
   * you have it (onSubmitEditing): fast typing can reach Return before the
   * last keystrokes land in state.
   */
  const addItem = useCallback(
    (key: FavoriteListKey, text?: string): AddResult => {
      if (!draft) return "empty";
      const { list, result } = withItem(draft.lists[key], text ?? pending[key] ?? "");
      if (result === "added") setDraft({ ...draft, lists: { ...draft.lists, [key]: list } });
      if (result === "added" || result === "duplicate") setPendingState((p) => ({ ...p, [key]: "" }));
      return result;
    },
    [draft, pending],
  );

  const removeItem = useCallback((key: FavoriteListKey, item: string) => {
    setDraft((d) => (d ? { ...d, lists: { ...d.lists, [key]: d.lists[key].filter((x) => x !== item) } } : d));
  }, []);

  const setWish = useCallback((wish: string) => {
    setDraft((d) => (d ? { ...d, wish: wish.slice(0, FAVORITE_LIMITS.wishLength) } : d));
  }, []);

  const save = useCallback(async (): Promise<SaveDraftResult> => {
    if (!draft || !teacher || !canEdit) {
      return { ok: false, reason: "error", error: "You can't edit these favorites." };
    }
    // Fold in anything still typed in an add field. A full list cannot take
    // another answer, so stop before writing and leave that text in the field.
    const lists = { ...draft.lists };
    const full: FavoriteListKey[] = [];
    for (const k of LIST_KEYS) {
      const folded = withItem(lists[k], pending[k] ?? "");
      lists[k] = folded.list;
      if (folded.result === "full") full.push(k);
    }
    if (full.length > 0) return { ok: false, reason: "full", keys: full };

    const favorites: FavoriteLists = {};
    for (const k of LIST_KEYS) if (lists[k].length > 0) favorites[k] = lists[k];
    const wish = draft.wish.trim() || null;

    setSaving(true);
    const r = await saveTeacherFavorites(teacher.userId, { favorites, wish });
    setSaving(false);
    if (!r.ok) return { ok: false, reason: "error", error: r.error };
    setDraft({ lists, wish: wish ?? "" });
    setPendingState({});
    return { ok: true };
  }, [draft, teacher, canEdit, pending]);

  return {
    teacher,
    isOwn: !!teacher && teacher.userId === me,
    canEdit,
    loading: loading || (!!teacher && !draft),
    error,
    reload,
    draft,
    pending,
    dirty,
    saving,
    setPending,
    addItem,
    removeItem,
    setWish,
    save,
  };
}

export type TeacherFavoritesEditorState = ReturnType<typeof useTeacherFavoritesEditor>;
