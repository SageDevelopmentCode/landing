// Session checks for server actions that use the service-role client.
//
// Server actions are public POST endpoints: anyone holding an action id can
// call one with any arguments. Actions that read or write through
// createAdminClient() bypass RLS, so they must check the caller themselves.
//
// No "use server" here on purpose: these helpers must not become actions.
import { cache } from "react";
import { createAdminClient, createServerSupabaseClient } from "@/app/lib/supabase-server";
import { assertCanActAsParent } from "@/app/lib/parent-access";
import { isStaffChatKind } from "@/app/messages/staff-chat";

const STAFF_ROLES = new Set(["teacher", "teacher_aide", "super_admin"]);

export type Caller = {
  id: string;
  role: string | null;
  isSuperAdmin: boolean;
  isStaff: boolean;
};

/** The signed-in user and their role, or null when signed out. Cached per request. */
export const getCaller = cache(async (): Promise<Caller | null> => {
  const supabase = await createServerSupabaseClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return null;

  const { data } = await createAdminClient()
    .schema("admin")
    .from("users")
    .select("role, is_deleted")
    .eq("id", user.id)
    .maybeSingle();

  const role = data && !data.is_deleted ? ((data.role as string | null) ?? null) : null;
  return {
    id: user.id,
    role,
    isSuperAdmin: role === "super_admin",
    isStaff: role !== null && STAFF_ROLES.has(role),
  };
});

/**
 * May the caller read or act as `targetUserId`? Themself, an active dashboard
 * grantee of that parent, or a super admin (admin "view as parent").
 */
export async function callerCanActFor(caller: Caller, targetUserId: string | null | undefined): Promise<boolean> {
  if (!targetUserId) return false;
  if (caller.id === targetUserId || caller.isSuperAdmin) return true;
  return !(await assertCanActAsParent(caller.id, targetUserId)).error;
}

/**
 * May the caller see this direct-message conversation? A participant, a
 * grantee of a participating parent (linked accounts see the main account's
 * threads), or a super admin. Staff chats are stricter: only a participant who
 * is active staff, with no super-admin or grantee access.
 */
export async function callerCanAccessConversation(caller: Caller, conversationId: string): Promise<boolean> {
  if (!conversationId) return false;

  const adminClient = createAdminClient();
  const { data: conversation, error } = await adminClient
    .schema("messaging")
    .from("conversations")
    .select("kind")
    .eq("id", conversationId)
    .maybeSingle();
  if (error || !conversation) return false;

  if (isStaffChatKind(conversation.kind as string)) {
    if (!caller.isStaff) return false;
    const { data: me } = await adminClient
      .schema("messaging")
      .from("conversation_participants")
      .select("user_id")
      .eq("conversation_id", conversationId)
      .eq("user_id", caller.id)
      .maybeSingle();
    return !!me;
  }

  if (caller.isSuperAdmin) return true;

  const [{ data: participants }, { data: grants }] = await Promise.all([
    adminClient
      .schema("messaging")
      .from("conversation_participants")
      .select("user_id")
      .eq("conversation_id", conversationId),
    adminClient
      .schema("parent_app")
      .from("dashboard_access_grants")
      .select("owner_id")
      .eq("grantee_id", caller.id)
      .eq("status", "active"),
  ]);

  const allowed = new Set<string>([caller.id, ...(grants ?? []).map((g) => g.owner_id as string)]);
  return (participants ?? []).some((p) => allowed.has(p.user_id as string));
}
