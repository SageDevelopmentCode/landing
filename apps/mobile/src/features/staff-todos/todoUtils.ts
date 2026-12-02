// Pure helpers for staff to-dos: row mapping, grouping and due labels.
// Calendar days are local "YYYY-MM-DD" keys (never toISOString()).
import type { GardenTint } from "@/components/garden";

export type TodoRow = {
  id: string;
  batch_id: string;
  assignee_id: string;
  title: string;
  notes: string | null;
  due_date: string | null;
  is_priority: boolean;
  is_private: boolean;
  completed_at: string | null;
  completed_by: string | null;
  created_by: string;
  created_at: string;
};

export type Todo = {
  id: string;
  batchId: string;
  assigneeId: string;
  title: string;
  notes: string | null;
  dueDate: string | null;
  isPriority: boolean;
  /** Only super admins can see it. */
  isPrivate: boolean;
  completedAt: string | null;
  completedBy: string | null;
  createdBy: string;
  createdAt: string;
};

export const TODO_COLUMNS =
  "id, batch_id, assignee_id, title, notes, due_date, is_priority, is_private, completed_at, completed_by, created_by, created_at";

export function toTodo(r: TodoRow): Todo {
  return {
    id: r.id,
    batchId: r.batch_id,
    assigneeId: r.assignee_id,
    title: r.title,
    notes: r.notes,
    dueDate: r.due_date,
    isPriority: r.is_priority,
    isPrivate: r.is_private ?? false,
    completedAt: r.completed_at,
    completedBy: r.completed_by,
    createdBy: r.created_by,
    createdAt: r.created_at,
  };
}

export type TodoGroupId = "overdue" | "today" | "upcoming" | "someday";

export type TodoGroup = { id: TodoGroupId; title: string; tint: GardenTint; items: Todo[] };

const GROUP_META: Record<TodoGroupId, { title: string; tint: GardenTint }> = {
  overdue: { title: "Overdue", tint: "coral" },
  today: { title: "Today", tint: "butter" },
  upcoming: { title: "Upcoming", tint: "sky" },
  someday: { title: "No date", tint: "sage" },
};

const GROUP_ORDER: TodoGroupId[] = ["overdue", "today", "upcoming", "someday"];

export function groupOf(t: Todo, today: string): TodoGroupId {
  if (!t.dueDate) return "someday";
  if (t.dueDate < today) return "overdue";
  if (t.dueDate === today) return "today";
  return "upcoming";
}

/** Priority first, then soonest due, then oldest added. */
export function compareOpen(a: Todo, b: Todo): number {
  if (a.isPriority !== b.isPriority) return a.isPriority ? -1 : 1;
  if (a.dueDate !== b.dueDate) {
    if (!a.dueDate) return 1;
    if (!b.dueDate) return -1;
    return a.dueDate < b.dueDate ? -1 : 1;
  }
  return a.createdAt < b.createdAt ? -1 : a.createdAt > b.createdAt ? 1 : 0;
}

/** Open to-dos in Overdue / Today / Upcoming / No date panels (empty panels left out). */
export function groupOpen(todos: Todo[], today: string): TodoGroup[] {
  const buckets: Record<TodoGroupId, Todo[]> = { overdue: [], today: [], upcoming: [], someday: [] };
  for (const t of todos) buckets[groupOf(t, today)].push(t);
  return GROUP_ORDER.filter((id) => buckets[id].length > 0).map((id) => ({
    id,
    ...GROUP_META[id],
    items: buckets[id].sort(compareOpen),
  }));
}

/** Most recently completed first. */
export function sortDone(todos: Todo[]): Todo[] {
  return [...todos].sort((a, b) => ((a.completedAt ?? "") < (b.completedAt ?? "") ? 1 : -1));
}

function keyToDate(key: string): Date {
  const [y, m, d] = key.split("-").map(Number);
  return new Date(y, (m ?? 1) - 1, d ?? 1, 12);
}

/** Whole days from `today` to `key` (negative = past). */
export function daysBetween(today: string, key: string): number {
  return Math.round((keyToDate(key).getTime() - keyToDate(today).getTime()) / 86_400_000);
}

/** "Today", "Tomorrow", "2 days overdue", "Fri, Dec 5" — plus the pill tint. */
export function dueMeta(key: string, today: string): { label: string; tint: GardenTint | null; a11y: string } {
  const diff = daysBetween(today, key);
  const pretty = keyToDate(key).toLocaleDateString("en-US", { weekday: "short", month: "short", day: "numeric" });
  if (diff < 0) {
    const n = -diff;
    const label = n === 1 ? "Yesterday" : `${n} days overdue`;
    return { label, tint: "coral", a11y: `Overdue, was due ${pretty}` };
  }
  if (diff === 0) return { label: "Today", tint: "butter", a11y: "Due today" };
  if (diff === 1) return { label: "Tomorrow", tint: null, a11y: "Due tomorrow" };
  return { label: pretty, tint: null, a11y: `Due ${pretty}` };
}

/** Other live copies of the same to-do (same batch, different person). */
export function batchSiblings(todo: Todo, all: Todo[]): Todo[] {
  return all.filter((t) => t.batchId === todo.batchId && t.id !== todo.id);
}

/** A v4-style id for linking copies of one to-do. Not used for anything secret. */
export function makeBatchId(): string {
  const hex = "0123456789abcdef";
  let out = "";
  for (let i = 0; i < 36; i++) {
    if (i === 8 || i === 13 || i === 18 || i === 23) out += "-";
    else if (i === 14) out += "4";
    else if (i === 19) out += hex[(Math.random() * 4) | 8];
    else out += hex[(Math.random() * 16) | 0];
  }
  return out;
}

/** True when the ISO timestamp falls within the last 7 days. */
export function isThisWeek(iso: string | null): boolean {
  if (!iso) return false;
  return Date.now() - new Date(iso).getTime() < 7 * 86_400_000;
}
