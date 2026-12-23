// Staff-only chats ("staff_direct" and "staff_group"). Only their members can
// see them: no super-admin override and no linked family accounts. The database
// enforces this (supabase/migrations/20261222120000_staff_messaging.sql).

export const STAFF_ATTACHMENTS_BUCKET = "staff-message-attachments";

export function isStaffChatKind(kind: string | null | undefined): boolean {
  return kind === "staff_direct" || kind === "staff_group";
}

/** Staff chats store a private storage path; everything else stores a full link. */
export function isPrivateAttachment(value: string | null | undefined): value is string {
  return !!value && !/^(https?|blob|data):/i.test(value);
}
