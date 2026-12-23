// Staff-only chats: one-on-one ("staff_direct") and group ("staff_group").
// Only their members can see them, and the database enforces that
// (supabase/migrations/20261222120000_staff_messaging.sql). Never copy message
// text from here into error reports: those are posted to Discord.
import { notifyError } from "@/lib/discord";
import { supabase } from "@/lib/supabase";
import type { Result } from "./messagingApi";

export const STAFF_BUCKET = "staff-message-attachments";
export const MAX_GROUP_NAME = 60;

export type StaffChatKind = "staff_direct" | "staff_group";

export function isStaffChatKind(kind: string | null | undefined): kind is StaffChatKind {
  return kind === "staff_direct" || kind === "staff_group";
}

export type StaffPerson = {
  id: string;
  name: string;
  role: string;
  photoUrl: string | null;
};

export type StaffChatMember = StaffPerson & { isOwner: boolean };

export type StaffChatDetails = {
  kind: StaffChatKind;
  name: string | null;
  canManage: boolean;
  members: StaffChatMember[];
};

export function staffRoleLabel(role: string | null | undefined): string {
  if (role === "super_admin") return "Admin";
  if (role === "teacher_aide") return "Teacher aide";
  return "Teacher";
}

/** Everyone on staff except me, A–Z. */
export async function fetchStaffDirectory(): Promise<Result & { people: StaffPerson[]; userId?: string }> {
  try {
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user) throw new Error("Not authenticated");
    const { data, error } = await supabase
      .schema("admin")
      .from("users")
      .select("id, full_name, profile_image_url, role")
      .in("role", ["teacher", "teacher_aide", "super_admin"])
      .eq("is_deleted", false)
      .neq("id", user.id)
      .order("full_name");
    if (error) throw error;
    return {
      ok: true,
      userId: user.id,
      people: (data ?? []).map((u) => ({
        id: u.id as string,
        name: (u.full_name as string | null)?.trim() || "Staff",
        role: u.role as string,
        photoUrl: (u.profile_image_url as string | null) ?? null,
      })),
    };
  } catch (e) {
    notifyError("staff-chat-directory", e);
    return { ok: false, people: [], error: e instanceof Error ? e.message : undefined };
  }
}

async function call(area: string, fn: string, args: Record<string, unknown>): Promise<Result> {
  try {
    const { error } = await supabase.rpc(fn, args);
    if (error) throw error;
    return { ok: true };
  } catch (e) {
    notifyError(area, e);
    return { ok: false, error: e instanceof Error ? e.message : undefined };
  }
}

/** `id` is made by the caller, so retrying after a dropped connection can't make a second group. */
export const createStaffGroup = (id: string, name: string, memberIds: string[]) =>
  call("staff-group-create", "create_staff_group", { p_id: id, p_name: name.trim(), p_member_ids: memberIds });

export const renameStaffGroup = (id: string, name: string) =>
  call("staff-group-rename", "rename_staff_group", { p_conversation_id: id, p_name: name.trim() });

export const addStaffGroupMembers = (id: string, memberIds: string[]) =>
  call("staff-group-add", "add_staff_group_members", { p_conversation_id: id, p_member_ids: memberIds });

export const removeStaffGroupMember = (id: string, memberId: string) =>
  call("staff-group-remove", "remove_staff_group_member", { p_conversation_id: id, p_member_id: memberId });

export const leaveStaffGroup = (id: string) =>
  call("staff-group-leave", "leave_staff_group", { p_conversation_id: id });

/** Members and permissions. `details` is null when I'm not (or no longer) a member. */
export async function fetchStaffChatDetails(id: string): Promise<Result & { details: StaffChatDetails | null }> {
  const { data, error } = await supabase.rpc("get_staff_conversation_details", { p_conversation_id: id });
  if (error) {
    notifyError("staff-chat-details", error);
    return { ok: false, details: null, error: error.message };
  }
  if (!data) return { ok: true, details: null };
  const d = data as {
    kind: StaffChatKind;
    name: string | null;
    can_manage: boolean;
    members:
      | { id: string; full_name: string | null; role: string; profile_image_url: string | null; is_owner: boolean }[]
      | null;
  };
  return {
    ok: true,
    details: {
      kind: d.kind,
      name: d.name,
      canManage: d.can_manage,
      members: (d.members ?? []).map((m) => ({
        id: m.id,
        name: m.full_name?.trim() || "Staff",
        role: m.role,
        photoUrl: m.profile_image_url,
        isOwner: m.is_owner,
      })),
    },
  };
}

// ── Private attachments ─────────────────────────────────────────────────────

const LINK_SECONDS = 60 * 60;
const RENEW_BEFORE_MS = 5 * 60 * 1000;

export type SignedLinks = Record<string, { url: string; expiresAt: number }>;

/** Staff chats store a private path. Anything with a scheme is already a usable link. */
export function isPrivatePath(value: string | null | undefined): value is string {
  return !!value && !/^[a-z][a-z0-9+.-]*:/i.test(value);
}

export function isLinkFresh(link: SignedLinks[string] | undefined): boolean {
  return !!link && link.expiresAt - Date.now() > RENEW_BEFORE_MS;
}

/** Short-lived links for private paths. Paths that fail are left out. */
export async function signStaffPaths(paths: string[]): Promise<SignedLinks> {
  if (!paths.length) return {};
  const { data, error } = await supabase.storage.from(STAFF_BUCKET).createSignedUrls(paths, LINK_SECONDS);
  if (error) {
    notifyError("staff-chat-attachment-links", error);
    return {};
  }
  const expiresAt = Date.now() + LINK_SECONDS * 1000;
  const out: SignedLinks = {};
  for (const d of data ?? []) if (d.path && d.signedUrl) out[d.path] = { url: d.signedUrl, expiresAt };
  return out;
}

/** RFC 4122 v4 id. Only needs to be unique: access never depends on it being secret. */
export function newId(): string {
  return "xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx".replace(/[xy]/g, (c) => {
    const r = Math.floor(Math.random() * 16);
    return (c === "x" ? r : (r & 0x3) | 0x8).toString(16);
  });
}
