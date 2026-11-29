// Push the assignee when another staff member gives them a to-do.
// Called by the "send-todo-notification" trigger on teachers.staff_todos
// (AFTER INSERT, only when the assignee is not the acting user). created_by is
// the batch owner. assigned_by is who added this copy; fall back to created_by
// when an older payload has no assigned_by. Authenticates with the
// x-webhook-secret header like the other notification functions.
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const EXPO_PUSH_URL = "https://exp.host/--/api/v2/push/send";
const WEEKDAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

type TodoRecord = {
  id: string;
  assignee_id: string;
  created_by: string;
  assigned_by?: string | null;
  title: string;
  due_date: string | null;
  is_priority: boolean;
  is_deleted: boolean;
};

function json(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json" },
  });
}

/** "YYYY-MM-DD" → "Fri, Dec 5" (a calendar day, no time zone shifts). */
function dueLabel(key: string): string {
  const [y, m, d] = key.split("-").map(Number);
  if (!y || !m || !d) return key;
  const day = new Date(Date.UTC(y, m - 1, d)).getUTCDay();
  return `${WEEKDAYS[day]}, ${MONTHS[m - 1]} ${d}`;
}

Deno.serve(async (req) => {
  const secret = Deno.env.get("WEBHOOK_SECRET");
  if (!secret || req.headers.get("x-webhook-secret") !== secret) {
    return json({ error: "Unauthorized" }, 401);
  }

  const payload = await req.json().catch(() => null);
  const record = payload?.record as TodoRecord | undefined;
  const actorId = record?.assigned_by || record?.created_by;
  if (!record?.id || !record.assignee_id || !actorId) return json({ ok: true, sent: 0 });
  if (record.assignee_id === actorId || record.is_deleted) return json({ ok: true, sent: 0 });

  const admin = createClient(
    Deno.env.get("SUPABASE_URL")!,
    (Deno.env.get("SB_SECRET_KEY") ?? Deno.env.get("SUPABASE_SERVICE_ROLE_KEY"))!,
  );

  const { data: users, error } = await admin
    .schema("admin")
    .from("users")
    .select("id, full_name, push_token, role")
    .in("id", [record.assignee_id, actorId]);
  if (error) return json({ ok: false, error: error.message }, 500);

  const assignee = users?.find((u: { id: string }) => u.id === record.assignee_id) as
    | { push_token: string | null; role: string | null }
    | undefined;
  const actor = users?.find((u: { id: string }) => u.id === actorId) as
    | { full_name: string | null }
    | undefined;

  if (!assignee?.push_token) return json({ ok: true, sent: 0, skipped: "no_push_token" });

  const actorFirst = actor?.full_name?.trim().split(/\s+/)[0];
  const title = actorFirst ? `New to-do from ${actorFirst}` : "New to-do";
  const parts = [`${record.is_priority ? "🚩 " : ""}${record.title.slice(0, 140)}`];
  if (record.due_date) parts.push(`due ${dueLabel(record.due_date)}`);

  const headers: Record<string, string> = {
    "Content-Type": "application/json",
    Accept: "application/json",
    "Accept-Encoding": "gzip, deflate",
  };
  const expoToken = Deno.env.get("EXPO_ACCESS_TOKEN");
  if (expoToken) headers.Authorization = `Bearer ${expoToken}`;

  const res = await fetch(EXPO_PUSH_URL, {
    method: "POST",
    headers,
    body: JSON.stringify([
      {
        to: assignee.push_token,
        title,
        body: parts.join(" · "),
        sound: "default",
        channelId: "messages",
        data: {
          todoId: record.id,
          assigneeId: record.assignee_id,
          role: assignee.role,
        },
      },
    ]),
  });

  const text = await res.text().catch(() => "");
  return json({ ok: res.ok, sent: res.ok ? 1 : 0, expo: text.slice(0, 500) }, res.ok ? 200 : 502);
});
