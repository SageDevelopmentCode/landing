// Staff To-Dos data + writes (teachers.staff_todos).
//   • one list per person in TODO_PEOPLE, plus an Everyone view
//   • assigning to several people inserts one row per person with a shared
//     batch_id, so each person ticks off their own copy
//   • anyone on staff can tick; only the creator / a super admin can edit or
//     delete (the DB guard trigger enforces the same rule)
//   • per-row lock for ticks so a run of quick taps all save (staff.md #1)
//   • writes check row counts: an RLS-blocked write changes 0 rows silently
//   • every load / write returns { ok } so the UI can give feedback
//   • the list hides copies completed more than 30 days ago; opening one loads
//     every live copy of its batch so a finished person is not assigned again
//   • saving an edit only removes people unchecked from the list the editor
//     showed, so someone added meanwhile by another admin is not lost
//   • a super admin can mark a to-do private: RLS hides it from everyone but
//     super admins, and it can only be assigned to super admins; the DB makes
//     the batch's deleted copies private too, so teachers can't read them
import type { BottomSheetModal } from "@gorhom/bottom-sheet";
import { useFocusEffect } from "@react-navigation/native";
import { useLocalSearchParams } from "expo-router";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { localDateKey, type GardenActionSheetHandle } from "@/components/garden";
import { notifyError } from "@/lib/discord";
import { supabase } from "@/lib/supabase";
import { useStaffRole } from "@/features/staff-shared/useStaffRole";
import { publishMyOpenTodos } from "./useMyOpenTodos";
import { matchTodoPeople, type StaffUserRow, type TodoPerson } from "./todoPeople";
import {
  TODO_COLUMNS,
  groupOpen,
  isThisWeek,
  makeBatchId,
  sortDone,
  toTodo,
  type Todo,
  type TodoRow,
} from "./todoUtils";

const TAG = "staff-todos";
/** Completed to-dos stay visible this long. */
const DONE_WINDOW_DAYS = 30;
/** A ticked row lingers in its group this long before moving to Completed. */
const LINGER_MS = 650;

export type LoadResult = { ok: boolean; error?: string };
export type WriteResult = { ok: boolean; error?: string; skipped?: boolean };

export type TodoDraft = {
  title: string;
  notes: string;
  /** "" = no date. */
  dueDate: string;
  isPriority: boolean;
  /** Super admins only: hidden from teachers, assignable to super admins only. */
  isPrivate: boolean;
  assigneeIds: string[];
};

export type ComposeMode = "new" | "edit" | "view";

/** "all" = Everyone. */
export type PersonFilter = string | "all";

type UserInfo = { name: string; firstName: string; photoUrl: string | null };

const PRIVATE_ASSIGNEE_ERROR = "Private to-dos can only go to super admins.";

function errMsg(e: unknown): string {
  if (e && typeof e === "object" && "message" in e) return String((e as { message: unknown }).message);
  return String(e);
}

/** Every live copy of one to-do. The list omits copies completed more than 30 days ago; this does not. */
async function fetchBatch(batchId: string): Promise<Todo[]> {
  const { data, error } = await supabase
    .schema("teachers")
    .from("staff_todos")
    .select(TODO_COLUMNS)
    .eq("batch_id", batchId)
    .eq("is_deleted", false)
    .order("created_at", { ascending: true });
  if (error) throw error;
  return ((data ?? []) as TodoRow[]).map(toTodo);
}

export function useStaffTodos() {
  const { userId, isSuperAdmin } = useStaffRole();
  const params = useLocalSearchParams<{ person?: string; todoId?: string }>();

  const [people, setPeople] = useState<TodoPerson[]>([]);
  const [users, setUsers] = useState<Record<string, UserInfo>>({});
  const [todos, setTodos] = useState<Todo[]>([]);
  const [today, setToday] = useState(() => localDateKey());
  const [loading, setLoading] = useState(true);
  const [loaded, setLoaded] = useState(false);
  const [loadError, setLoadError] = useState(false);
  const reqId = useRef(0);
  const missingReported = useRef("");

  const [selected, setSelected] = useState<PersonFilter | null>(null);
  const [showDone, setShowDone] = useState(false);
  const [highlightId, setHighlightId] = useState<string | null>(null);

  const [pending, setPending] = useState<Record<string, true>>({});
  const pendingRef = useRef<Record<string, true>>({});
  const [lingering, setLingering] = useState<Record<string, true>>({});
  const lingerTimers = useRef<Record<string, ReturnType<typeof setTimeout>>>({});

  const composeRef = useRef<BottomSheetModal>(null);
  const actionsRef = useRef<GardenActionSheetHandle>(null);
  const composeReq = useRef(0);
  const [composeMode, setComposeMode] = useState<ComposeMode>("new");
  const [composeTodo, setComposeTodo] = useState<Todo | null>(null);
  const [composeBatch, setComposeBatch] = useState<Todo[] | null>(null);
  const [composePreset, setComposePreset] = useState<string[]>([]);

  useEffect(
    () => () => {
      for (const t of Object.values(lingerTimers.current)) clearTimeout(t);
    },
    [],
  );

  // ── Load ──────────────────────────────────────────────────────────────────
  const load = useCallback(async (): Promise<LoadResult> => {
    const seq = ++reqId.current;
    setToday(localDateKey());
    try {
      const since = new Date(Date.now() - DONE_WINDOW_DAYS * 86_400_000).toISOString();
      const [usersRes, todosRes] = await Promise.all([
        supabase
          .schema("admin")
          .from("users")
          .select("id, full_name, profile_image_url, role")
          .in("role", ["teacher", "super_admin"]),
        supabase
          .schema("teachers")
          .from("staff_todos")
          .select(TODO_COLUMNS)
          .eq("is_deleted", false)
          .or(`completed_at.is.null,completed_at.gte.${since}`)
          .order("created_at", { ascending: true })
          .limit(1000),
      ]);
      if (seq !== reqId.current) return { ok: true };
      if (usersRes.error) throw usersRes.error;
      if (todosRes.error) throw todosRes.error;

      const rows = (usersRes.data ?? []) as StaffUserRow[];
      const { people: matched, missing } = matchTodoPeople(rows);
      const missingKey = missing.join("|");
      if (missing.length && missingKey !== missingReported.current) {
        missingReported.current = missingKey;
        void notifyError(TAG, new Error(`To-do people without a staff account match: ${missing.join(", ")}`));
      }

      const info: Record<string, UserInfo> = {};
      for (const r of rows) {
        const name = r.full_name?.trim() || "Staff";
        info[r.id] = { name, firstName: name.split(/\s+/)[0], photoUrl: r.profile_image_url ?? null };
      }
      // The list's own spelling wins for the five people.
      for (const p of matched) info[p.id] = { name: p.name, firstName: p.firstName, photoUrl: p.photoUrl };

      setUsers(info);
      setPeople(matched);
      setTodos(((todosRes.data ?? []) as TodoRow[]).map(toTodo));
      setLoadError(false);
      setLoaded(true);
      return { ok: true };
    } catch (e) {
      if (seq !== reqId.current) return { ok: true };
      void notifyError(TAG, e);
      setLoadError(true);
      return { ok: false, error: errMsg(e) };
    } finally {
      if (seq === reqId.current) setLoading(false);
    }
  }, []);

  // First load + quiet reload whenever the screen comes back into focus.
  useFocusEffect(
    useCallback(() => {
      void load();
    }, [load]),
  );

  const retry = useCallback(async () => {
    setLoading(true);
    return load();
  }, [load]);

  // A push tap opens the right person and briefly highlights the to-do.
  useEffect(() => {
    if (params.person) setSelected(params.person);
    if (params.todoId) {
      setHighlightId(params.todoId);
      const t = setTimeout(() => setHighlightId(null), 2600);
      return () => clearTimeout(t);
    }
  }, [params.person, params.todoId]);

  // ── Derived ───────────────────────────────────────────────────────────────
  const meInList = !!userId && people.some((p) => p.id === userId);
  const selectedId: PersonFilter = selected ?? (meInList && userId ? userId : "all");
  const selectedPerson = selectedId === "all" ? null : (people.find((p) => p.id === selectedId) ?? null);

  const peopleIds = useMemo(() => new Set(people.map((p) => p.id)), [people]);
  /** Who a private to-do can be assigned to. */
  const privatePeople = useMemo(() => people.filter((p) => p.isSuperAdmin), [people]);
  const privateIds = useMemo(() => new Set(privatePeople.map((p) => p.id)), [privatePeople]);

  const visible = useMemo(
    () =>
      selectedId === "all"
        ? todos.filter((t) => peopleIds.has(t.assigneeId))
        : todos.filter((t) => t.assigneeId === selectedId),
    [todos, selectedId, peopleIds],
  );

  const openTodos = useMemo(() => visible.filter((t) => !t.completedAt || lingering[t.id]), [visible, lingering]);
  const groups = useMemo(() => groupOpen(openTodos, today), [openTodos, today]);
  const doneTodos = useMemo(() => sortDone(visible.filter((t) => t.completedAt && !lingering[t.id])), [visible, lingering]);
  const openCount = useMemo(() => visible.filter((t) => !t.completedAt).length, [visible]);
  const doneThisWeek = useMemo(() => visible.filter((t) => isThisWeek(t.completedAt)).length, [visible]);

  const openCounts = useMemo(() => {
    const m: Record<string, number> = {};
    for (const t of todos) if (!t.completedAt) m[t.assigneeId] = (m[t.assigneeId] ?? 0) + 1;
    return m;
  }, [todos]);
  // Keep the To-Dos tab badge in step with what this screen shows.
  const myOpen = userId ? (openCounts[userId] ?? 0) : 0;
  useEffect(() => {
    if (loaded) publishMyOpenTodos(myOpen);
  }, [loaded, myOpen]);
  const everyoneOpen = useMemo(
    () => todos.filter((t) => !t.completedAt && peopleIds.has(t.assigneeId)).length,
    [todos, peopleIds],
  );

  const canEdit = useCallback(
    (t: Todo) => isSuperAdmin || (!!userId && t.createdBy === userId),
    [isSuperAdmin, userId],
  );

  const userName = useCallback((id: string | null | undefined) => (id ? (users[id]?.firstName ?? "Staff") : ""), [users]);
  const userInfo = useCallback((id: string | null | undefined) => (id ? (users[id] ?? null) : null), [users]);

  const siblingsOf = useCallback(
    (t: Todo) => todos.filter((x) => x.batchId === t.batchId && x.id !== t.id),
    [todos],
  );

  // ── UI state ──────────────────────────────────────────────────────────────
  const select = useCallback((id: PersonFilter) => setSelected(id), []);
  const toggleShowDone = useCallback(() => setShowDone((v) => !v), []);

  const openNew = useCallback(
    (presetIds?: string[]) => {
      composeReq.current += 1;
      setComposeMode("new");
      setComposeTodo(null);
      setComposeBatch(null);
      setComposePreset(presetIds ?? (selectedId === "all" ? [] : [selectedId]));
      requestAnimationFrame(() => composeRef.current?.present());
    },
    [selectedId],
  );

  const openTodo = useCallback(
    async (todo: Todo): Promise<LoadResult> => {
      const seq = ++composeReq.current;
      try {
        const batch = await fetchBatch(todo.batchId);
        if (seq !== composeReq.current) return { ok: true };
        setComposeMode(canEdit(todo) ? "edit" : "view");
        setComposeTodo(todo);
        setComposeBatch(batch.length ? batch : [todo]);
        setComposePreset([]);
        requestAnimationFrame(() => composeRef.current?.present());
        return { ok: true };
      } catch (e) {
        if (seq !== composeReq.current) return { ok: true };
        void notifyError(`${TAG}-open`, e);
        return { ok: false, error: errMsg(e) };
      }
    },
    [canEdit],
  );

  const closeCompose = useCallback(() => composeRef.current?.dismiss(), []);

  // ── Writes ────────────────────────────────────────────────────────────────
  const setRowPending = (id: string, on: boolean) => {
    setPending((prev) => {
      const next = { ...prev };
      if (on) next[id] = true;
      else delete next[id];
      pendingRef.current = next;
      return next;
    });
  };

  const linger = (id: string) => {
    if (lingerTimers.current[id]) clearTimeout(lingerTimers.current[id]);
    setLingering((prev) => ({ ...prev, [id]: true }));
    lingerTimers.current[id] = setTimeout(() => {
      delete lingerTimers.current[id];
      setLingering((prev) => {
        const next = { ...prev };
        delete next[id];
        return next;
      });
    }, LINGER_MS);
  };

  const create = useCallback(
    async (draft: TodoDraft): Promise<WriteResult & { count?: number }> => {
      const title = draft.title.trim();
      if (!userId) return { ok: false, error: "Sign in again to add to-dos." };
      if (!title) return { ok: false, error: "Give the to-do a name." };
      if (!draft.assigneeIds.length) return { ok: false, error: "Pick at least one person." };
      const isPrivate = isSuperAdmin && draft.isPrivate;
      if (isPrivate && draft.assigneeIds.some((id) => !privateIds.has(id))) {
        return { ok: false, error: PRIVATE_ASSIGNEE_ERROR };
      }
      try {
        const batchId = makeBatchId();
        const rows = draft.assigneeIds.map((assigneeId) => ({
          batch_id: batchId,
          assignee_id: assigneeId,
          title,
          notes: draft.notes.trim() || null,
          due_date: draft.dueDate || null,
          is_priority: draft.isPriority,
          is_private: isPrivate,
          created_by: userId,
          // The insert policy requires assigned_by = auth.uid(); the DB guard
          // sets it too, but sending it keeps the row valid on its own.
          assigned_by: userId,
        }));
        const { data, error } = await supabase.schema("teachers").from("staff_todos").insert(rows).select(TODO_COLUMNS);
        if (error) throw error;
        const added = ((data ?? []) as TodoRow[]).map(toTodo);
        if (added.length !== rows.length) throw new Error(`Inserted ${added.length} of ${rows.length} to-dos`);
        setTodos((prev) => [...prev, ...added]);
        return { ok: true, count: added.length };
      } catch (e) {
        void notifyError(`${TAG}-create`, e);
        return { ok: false, error: errMsg(e) };
      }
    },
    [userId, isSuperAdmin, privateIds],
  );

  /**
   * Save an edit. `shownAssigneeIds` is the assignee list the editor showed when
   * editing began: only people unchecked from it are removed, so a copy someone
   * else added while the editor was open is kept (and gets the same patch).
   */
  const update = useCallback(
    async (todo: Todo, draft: TodoDraft, shownAssigneeIds: string[]): Promise<WriteResult> => {
      const title = draft.title.trim();
      if (!userId) return { ok: false, error: "Sign in again to edit to-dos." };
      if (!title) return { ok: false, error: "Give the to-do a name." };
      if (!draft.assigneeIds.length) return { ok: false, error: "Pick at least one person." };
      // Only a super admin can change privacy; anyone else keeps what it was.
      const isPrivate = isSuperAdmin ? draft.isPrivate : todo.isPrivate;
      if (isPrivate && draft.assigneeIds.some((id) => !privateIds.has(id))) {
        return { ok: false, error: PRIVATE_ASSIGNEE_ERROR };
      }
      const want = new Set(draft.assigneeIds);
      const shown = new Set(shownAssigneeIds);
      const patch = {
        title,
        notes: draft.notes.trim() || null,
        due_date: draft.dueDate || null,
        is_priority: draft.isPriority,
        is_private: isPrivate,
      };
      try {
        // Diff against every live copy, including ones the list hides after 30 days.
        const batch = await fetchBatch(todo.batchId);
        const have = new Set(batch.map((t) => t.assigneeId));
        const tbl = () => supabase.schema("teachers").from("staff_todos");

        // Only people the editor saw and unchecked come off. Copies added by
        // someone else after the editor opened are not in `shown`, so they stay.
        const drop = batch.filter((t) => shown.has(t.assigneeId) && !want.has(t.assigneeId));
        const dropSet = new Set(drop.map((t) => t.id));

        // 1. Patch every kept copy (including ones added meanwhile). This runs
        // before adding people: a new copy turns private in the DB if any live
        // copy in the batch is private, so making a to-do public must land on
        // every live copy (kept and about-to-be-removed) before a teacher is added.
        const keepIds = batch.filter((t) => !dropSet.has(t.id)).map((t) => t.id);
        if (keepIds.length) {
          const { error, count } = await tbl().update(patch, { count: "exact" }).in("id", keepIds);
          if (error) throw error;
          if (!count) throw new Error("No to-dos were updated (not allowed?)");
        }

        // 1b. Copies being removed stay live until step 3, so when the to-do is
        // going public, clear their privacy too (privacy only; they're removed next).
        const unprivateIds = isPrivate ? [] : drop.filter((t) => t.isPrivate).map((t) => t.id);
        if (unprivateIds.length) {
          const { error, count } = await tbl()
            .update({ is_private: false }, { count: "exact" })
            .in("id", unprivateIds);
          if (error) throw error;
          if (!count) throw new Error("No to-dos were updated (not allowed?)");
        }

        // 2. Add copies for newly picked people (add before you remove).
        const toAdd = draft.assigneeIds.filter((id) => !have.has(id));
        if (toAdd.length) {
          const { error } = await tbl().insert(
            toAdd.map((assigneeId) => ({
              ...patch,
              batch_id: todo.batchId,
              assignee_id: assigneeId,
              // Every copy in a batch keeps the batch owner, so the owner can
              // still edit / delete the whole batch after a super admin adds
              // someone. The DB insert guard enforces this either way.
              created_by: todo.createdBy,
              assigned_by: userId,
            })),
          );
          if (error) throw error;
        }

        // 3. Soft-delete copies for people taken off it. If the to-do is now
        //    private, the DB guard marks these copies private as well.
        const dropIds = drop.map((t) => t.id);
        if (dropIds.length) {
          const { error, count } = await tbl().update({ is_deleted: true }, { count: "exact" }).in("id", dropIds);
          if (error) throw error;
          if (!count) throw new Error("No to-dos were removed (not allowed?)");
        }

        await load();
        return { ok: true };
      } catch (e) {
        void notifyError(`${TAG}-update`, e);
        await load();
        return { ok: false, error: errMsg(e) };
      }
    },
    [userId, isSuperAdmin, privateIds, load],
  );

  /** Tick or untick. Returns the new state in `done`. */
  const toggleDone = useCallback(
    async (todo: Todo): Promise<WriteResult & { done?: boolean }> => {
      if (pendingRef.current[todo.id]) return { ok: false, skipped: true };
      const current = todos.find((t) => t.id === todo.id) ?? todo;
      const done = !current.completedAt;
      const completedAt = done ? new Date().toISOString() : null;
      const prevState = { completedAt: current.completedAt, completedBy: current.completedBy };

      setRowPending(todo.id, true);
      if (done) linger(todo.id);
      setTodos((prev) =>
        prev.map((t) =>
          t.id === todo.id ? { ...t, completedAt, completedBy: done ? (userId ?? null) : null } : t,
        ),
      );
      try {
        const { error, count } = await supabase
          .schema("teachers")
          .from("staff_todos")
          .update({ completed_at: completedAt }, { count: "exact" })
          .eq("id", todo.id);
        if (error) throw error;
        if (!count) throw new Error("To-do not updated (deleted or not allowed?)");
        return { ok: true, done };
      } catch (e) {
        void notifyError(`${TAG}-toggle`, e);
        setTodos((prev) => prev.map((t) => (t.id === todo.id ? { ...t, ...prevState } : t)));
        return { ok: false, error: errMsg(e) };
      } finally {
        setRowPending(todo.id, false);
      }
    },
    [todos, userId],
  );

  /** Soft-delete this copy ("mine") or every copy in the batch. Returns the ids for Undo. */
  const remove = useCallback(
    async (todo: Todo, scope: "mine" | "batch"): Promise<WriteResult & { ids?: string[] }> => {
      const ids = scope === "batch" ? todos.filter((t) => t.batchId === todo.batchId).map((t) => t.id) : [todo.id];
      try {
        const { error, count } = await supabase
          .schema("teachers")
          .from("staff_todos")
          .update({ is_deleted: true }, { count: "exact" })
          .in("id", ids);
        if (error) throw error;
        if (!count) throw new Error("No to-dos were deleted (not allowed?)");
        const gone = new Set(ids);
        setTodos((prev) => prev.filter((t) => !gone.has(t.id)));
        return { ok: true, ids };
      } catch (e) {
        void notifyError(`${TAG}-delete`, e);
        return { ok: false, error: errMsg(e) };
      }
    },
    [todos],
  );

  const restore = useCallback(
    async (ids: string[]): Promise<WriteResult> => {
      try {
        const { data, error } = await supabase.schema("teachers").rpc("restore_staff_todos", { todo_ids: ids });
        if (error) throw error;
        if (!data) throw new Error("Nothing restored");
        await load();
        return { ok: true };
      } catch (e) {
        void notifyError(`${TAG}-restore`, e);
        return { ok: false, error: errMsg(e) };
      }
    },
    [load],
  );

  return {
    userId,
    isSuperAdmin,
    today,
    // data
    people,
    privatePeople,
    todos,
    groups,
    doneTodos,
    openCount,
    doneThisWeek,
    openCounts,
    everyoneOpen,
    loading,
    loaded,
    loadError,
    // selection
    selectedId,
    selectedPerson,
    select,
    showDone,
    toggleShowDone,
    highlightId,
    pending,
    // helpers
    canEdit,
    userName,
    userInfo,
    siblingsOf,
    // compose
    composeRef,
    actionsRef,
    composeMode,
    composeTodo,
    composeBatch,
    composePreset,
    openNew,
    openTodo,
    closeCompose,
    // loads + writes
    reload: load,
    retry,
    create,
    update,
    toggleDone,
    remove,
    restore,
  };
}

export type StaffTodos = ReturnType<typeof useStaffTodos>;
