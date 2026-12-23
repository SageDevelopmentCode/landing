"use server";

import { createServerSupabaseClient, createAdminClient } from "@/app/lib/supabase-server";
import { revalidatePath } from "next/cache";
import { sendDiscordNotification, createErrorEmbed } from "@/app/lib/discord";
import { getCaller, callerCanActFor, callerCanAccessConversation } from "@/app/lib/action-auth";
import { STAFF_ATTACHMENTS_BUCKET, isPrivateAttachment, isStaffChatKind } from "@/app/messages/staff-chat";

export type ConversationWithMeta = {
  id: string;
  updated_at: string;
  otherUser: {
    id: string;
    full_name: string;
    role: string | null;
    profile_image_url: string | null;
  } | null;
  lastMessage: {
    body: string;
    created_at: string;
    sender_id: string;
  } | null;
  unreadCount: number;
  isGroup: boolean;
  displayName: string | null;
  studentId: string | null;
  teacherId: string | null;
  participantCount: number;
  /** "direct" | "household_teacher" | "staff_direct" | "staff_group" */
  kind: string | null;
};

export type ConversationParticipant = {
  id: string;
  full_name: string;
  role: string | null;
  profile_image_url: string | null;
};

export type MessageRow = {
  id: string;
  conversation_id: string;
  sender_id: string;
  body: string;
  created_at: string;
  read_at: string | null;
  image_url: string | null;
  file_url: string | null;
  file_name: string | null;
  sender_name?: string | null;
};

type SupabaseServerClient = Awaited<ReturnType<typeof createServerSupabaseClient>>;

/** How long a staff attachment link works. Reopening the chat makes a new one. */
const STAFF_LINK_SECONDS = 60 * 60;

/**
 * Swap private staff-chat attachment paths for short-lived links. Signed as the
 * signed-in user, so storage rules decide whether they may open the file.
 */
async function signStaffAttachments<T extends { image_url: string | null; file_url: string | null }>(
  supabase: SupabaseServerClient,
  rows: T[],
): Promise<T[]> {
  const paths = [...new Set(rows.flatMap((m) => [m.image_url, m.file_url]).filter(isPrivateAttachment))];
  if (!paths.length) return rows;
  const { data } = await supabase.storage.from(STAFF_ATTACHMENTS_BUCKET).createSignedUrls(paths, STAFF_LINK_SECONDS);
  const byPath = new Map((data ?? []).map((d) => [d.path, d.signedUrl]));
  const link = (v: string | null) => (isPrivateAttachment(v) ? (byPath.get(v) ?? null) : v);
  return rows.map((m) => ({ ...m, image_url: link(m.image_url), file_url: link(m.file_url) }));
}

async function conversationKind(conversationId: string): Promise<string | null> {
  const { data } = await createAdminClient()
    .schema("messaging")
    .from("conversations")
    .select("kind")
    .eq("id", conversationId)
    .maybeSingle();
  return (data?.kind as string | undefined) ?? null;
}

export async function getConversations(userId: string): Promise<ConversationWithMeta[]> {
  const caller = await getCaller();
  if (!caller || !(await callerCanActFor(caller, userId))) return [];

  const adminClient = createAdminClient();

  const { data, error } = await adminClient.rpc("get_conversations_with_meta", {
    p_user_id: userId,
  });

  if (error) {
    console.error("[getConversations] rpc error:", error);
    void sendDiscordNotification(
      createErrorEmbed({
        context: "getConversations – get_conversations_with_meta RPC",
        error: error.message,
        details: { userId },
      })
    ).catch(() => {});
    return [];
  }

  type ConversationMetaRow = {
    conversation_id: string;
    updated_at: string;
    other_user_id: string | null;
    other_full_name: string | null;
    other_role: string | null;
    other_profile_image_url: string | null;
    last_message_body: string | null;
    last_message_created_at: string | null;
    last_message_sender_id: string | null;
    unread_count: number;
    is_group: boolean;
    display_name: string | null;
    student_id: string | null;
    teacher_id: string | null;
    participant_count: number;
    kind?: string | null;
  };

  // Staff chats are only ever listed for the person themself, never "view as".
  const rows = ((data ?? []) as ConversationMetaRow[]).filter(
    (row) => caller.id === userId || !isStaffChatKind(row.kind),
  );

  return rows.map((row) => ({
    id: row.conversation_id,
    updated_at: row.updated_at,
    otherUser: row.other_user_id
      ? {
          id: row.other_user_id,
          full_name: row.other_full_name ?? "Unknown",
          role: row.other_role ?? null,
          profile_image_url: row.other_profile_image_url ?? null,
        }
      : null,
    lastMessage: row.last_message_body
      ? {
          body: row.last_message_body,
          created_at: row.last_message_created_at!,
          sender_id: row.last_message_sender_id!,
        }
      : null,
    unreadCount: Number(row.unread_count ?? 0),
    isGroup:
      Boolean(row.is_group) ||
      (!row.other_user_id && Boolean(row.display_name)),
    displayName: row.display_name ?? null,
    studentId: row.student_id ?? null,
    teacherId: row.teacher_id ?? null,
    participantCount: Number(row.participant_count ?? 0),
    kind: row.kind ?? null,
  }));
}

export async function getMessages(conversationId: string): Promise<MessageRow[]> {
  const caller = await getCaller();
  if (!caller || !(await callerCanAccessConversation(caller, conversationId))) return [];

  const supabase = await createServerSupabaseClient();

  const { data, error } = await supabase
    .schema("messaging")
    .from("messages")
    .select("id, conversation_id, sender_id, body, created_at, read_at, image_url, file_url, file_name")
    .eq("conversation_id", conversationId)
    .order("created_at", { ascending: true });

  if (error || !data?.length) return data ?? [];

  const signed = await signStaffAttachments(supabase, data);
  const senderIds = [...new Set(data.map((m) => m.sender_id))];
  const adminClient = createAdminClient();
  const { data: senders } = await adminClient
    .schema("admin")
    .from("users")
    .select("id, full_name")
    .in("id", senderIds);

  const nameMap = Object.fromEntries(
    (senders ?? []).map((s) => [s.id, s.full_name ?? "Unknown"]),
  );

  return signed.map((m) => ({
    ...m,
    sender_name: nameMap[m.sender_id] ?? null,
  }));
}

export async function getConversationParticipants(
  conversationId: string,
): Promise<ConversationParticipant[]> {
  const caller = await getCaller();
  if (!caller || !(await callerCanAccessConversation(caller, conversationId))) return [];

  const adminClient = createAdminClient();

  const { data: participants } = await adminClient
    .schema("messaging")
    .from("conversation_participants")
    .select("user_id")
    .eq("conversation_id", conversationId);

  const userIds = (participants ?? []).map((p) => p.user_id);
  if (!userIds.length) return [];

  const { data: users } = await adminClient
    .schema("admin")
    .from("users")
    .select("id, full_name, role, profile_image_url")
    .in("id", userIds)
    .eq("is_deleted", false);

  return (users ?? []).map((u) => ({
    id: u.id,
    full_name: u.full_name ?? "Unknown",
    role: u.role ?? null,
    profile_image_url: u.profile_image_url ?? null,
  }));
}

export async function findOrCreateHouseholdTeacherConversation(
  studentId: string,
  teacherId: string,
): Promise<string | null> {
  const supabase = await createServerSupabaseClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return null;

  const adminClient = createAdminClient();
  const { data, error } = await adminClient.rpc(
    "find_or_create_household_teacher_conversation",
    {
      p_student_id: studentId,
      p_teacher_id: teacherId,
      p_caller_id: user.id,
    },
  );

  if (error) {
    console.error("[findOrCreateHouseholdTeacherConversation] rpc error:", error);
    void sendDiscordNotification(
      createErrorEmbed({
        context: "findOrCreateHouseholdTeacherConversation RPC",
        error: error.message,
        details: { studentId, teacherId, callerId: user.id },
      }),
    ).catch(() => {});
    return null;
  }

  return data as string;
}

export async function sendMessage(
  conversationId: string,
  body: string,
  imageUrl?: string,
  fileUrl?: string,
  fileName?: string,
): Promise<MessageRow | null> {
  const supabase = await createServerSupabaseClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return null;

  const { data, error } = await supabase
    .schema("messaging")
    .from("messages")
    .insert({
      conversation_id: conversationId,
      sender_id: user.id,
      body,
      ...(imageUrl ? { image_url: imageUrl } : {}),
      ...(fileUrl  ? { file_url: fileUrl, file_name: fileName ?? "attachment" } : {}),
    })
    .select()
    .single();

  if (error) return null;

  // Update conversation updated_at
  await supabase
    .schema("messaging")
    .from("conversations")
    .update({ updated_at: new Date().toISOString() })
    .eq("id", conversationId);

  revalidatePath("/parent/messages");
  const [message] = await signStaffAttachments(supabase, [data as MessageRow]);
  return message;
}

export async function createConversation(
  currentUserId: string,
  recipientId: string
): Promise<string | null> {
  // Only ever start a conversation as yourself.
  const caller = await getCaller();
  if (!caller || caller.id !== currentUserId || !recipientId || recipientId === currentUserId) return null;

  const supabase = await createServerSupabaseClient();
  const adminClient = createAdminClient();

  // Two staff members: the database finds or creates their private staff chat.
  if (caller.isStaff) {
    const { data: recipient } = await adminClient
      .schema("admin")
      .from("users")
      .select("role")
      .eq("id", recipientId)
      .maybeSingle();
    if (["teacher", "teacher_aide", "super_admin"].includes(recipient?.role ?? "")) {
      const { data: staffChatId, error: staffError } = await supabase.rpc("find_or_create_conversation", {
        other_user_id: recipientId,
      });
      if (staffError) console.error("[createConversation] staff chat error:", staffError.message);
      return (staffChatId as string | null) ?? null;
    }
  }

  // Check if a 1-on-1 conversation already exists between these two users
  const { data: myConvos } = await supabase
    .schema("messaging")
    .from("conversation_participants")
    .select("conversation_id")
    .eq("user_id", currentUserId);

  if (myConvos?.length) {
    const myConvoIds = myConvos.map((r) => r.conversation_id);
    const { data: sharedConvos } = await adminClient
      .schema("messaging")
      .from("conversation_participants")
      .select("conversation_id")
      .eq("user_id", recipientId)
      .in("conversation_id", myConvoIds);

    if (sharedConvos?.length) {
      const { data: usable } = await adminClient
        .schema("messaging")
        .from("conversations")
        .select("id, kind")
        .in("id", sharedConvos.map((c) => c.conversation_id));
      const match = (usable ?? []).find((c) => !isStaffChatKind(c.kind));
      if (match) return match.id;
    }
  }

  // Use admin client for all writes — bypasses RLS for conversation creation
  const { data: newConvo, error: cErr } = await adminClient
    .schema("messaging")
    .from("conversations")
    .insert({})
    .select("id")
    .single();

  if (cErr || !newConvo) {
    console.error("[createConversation] insert conversation error:", cErr);
    return null;
  }
  console.log("[createConversation] created conversation:", newConvo.id);

  const { error: p1Err } = await adminClient
    .schema("messaging")
    .from("conversation_participants")
    .insert({ conversation_id: newConvo.id, user_id: currentUserId });

  if (p1Err) {
    console.error("[createConversation] insert self participant error:", p1Err);
    return null;
  }
  console.log("[createConversation] inserted self participant:", currentUserId);

  const { error: p2Err } = await adminClient
    .schema("messaging")
    .from("conversation_participants")
    .insert({ conversation_id: newConvo.id, user_id: recipientId });

  if (p2Err) {
    console.error("[createConversation] insert other participant error:", p2Err);
    return null;
  }
  console.log("[createConversation] inserted other participant:", recipientId);

  return newConvo.id;
}

export async function searchUsers(query: string, currentUserId: string): Promise<UserSearchResult[]> {
  if (!query.trim()) return [];
  const caller = await getCaller();
  if (!caller || !(await callerCanActFor(caller, currentUserId))) return [];

  const adminClient = createAdminClient();

  const [staffResult, enrolledResult] = await Promise.all([
    adminClient
      .schema("admin")
      .from("users")
      .select("id, full_name, profile_image_url, role")
      .ilike("full_name", `%${query}%`)
      .in("role", ["teacher", "super_admin"])
      .eq("is_deleted", false)
      .limit(10),
    adminClient
      .schema("parent_app")
      .from("applications")
      .select("user_id")
      .eq("status", "enrolled"),
  ]);

  const staffResults: UserSearchResult[] = (staffResult.data ?? []).map((u) => ({
    id: u.id,
    full_name: u.full_name,
    profile_image_url: u.profile_image_url ?? null,
    role: u.role,
  }));

  const enrolledUserIds = (enrolledResult.data ?? []).map((r: { user_id: string }) => r.user_id);
  let parentResults: UserSearchResult[] = [];

  if (enrolledUserIds.length > 0) {
    const { data: parents } = await adminClient
      .schema("admin")
      .from("users")
      .select("id, full_name, profile_image_url, role")
      .ilike("full_name", `%${query}%`)
      .eq("role", "parent")
      .eq("is_deleted", false)
      .neq("id", currentUserId)
      .in("id", enrolledUserIds)
      .limit(10);

    const rawParents = parents ?? [];
    const noPhotoParentIds = rawParents.filter((u) => !u.profile_image_url).map((u) => u.id);
    const childPhotos: Record<string, string> = {};
    if (noPhotoParentIds.length > 0) {
      const { data: students } = await adminClient
        .schema("admin")
        .from("students")
        .select("parent_id, profile_image_url")
        .in("parent_id", noPhotoParentIds)
        .eq("is_deleted", false)
        .not("profile_image_url", "is", null);
      for (const s of students ?? []) {
        if (s.parent_id && s.profile_image_url && !childPhotos[s.parent_id]) {
          childPhotos[s.parent_id] = s.profile_image_url;
        }
      }
    }
    parentResults = rawParents.map((u) => ({
      id: u.id,
      full_name: u.full_name,
      profile_image_url: u.profile_image_url ?? childPhotos[u.id] ?? null,
      role: u.role,
    }));
  }

  const seen = new Set<string>();
  const merged: UserSearchResult[] = [];
  for (const u of [...staffResults, ...parentResults]) {
    if (!seen.has(u.id)) {
      seen.add(u.id);
      merged.push(u);
    }
  }
  return merged.slice(0, 10);
}

export type EnrolledParent = {
  id: string;
  full_name: string;
  profile_image_url: string | null;
  role: string;
  child_grade: string | null;
  child_names: string[];
};

export async function getEnrolledParents(currentUserId: string): Promise<EnrolledParent[]> {
  const caller = await getCaller();
  if (!caller || !(await callerCanActFor(caller, currentUserId))) return [];

  const adminClient = createAdminClient();

  const { data: enrolled } = await adminClient
    .schema("parent_app")
    .from("applications")
    .select("user_id, child_grade")
    .eq("status", "enrolled");

  const gradeMap: Record<string, string | null> = {};
  const enrolledIds = (enrolled ?? [])
    .filter((r: { user_id: string; child_grade: string | null }) => r.user_id !== currentUserId)
    .map((r: { user_id: string; child_grade: string | null }) => {
      gradeMap[r.user_id] = r.child_grade ?? null;
      return r.user_id;
    });

  if (enrolledIds.length === 0) return [];

  const { data: parents } = await adminClient
    .schema("admin")
    .from("users")
    .select("id, full_name, profile_image_url, role")
    .eq("role", "parent")
    .eq("is_deleted", false)
    .in("id", enrolledIds);

  if (!parents?.length) return [];

  const allParentIds = parents.map((p) => p.id);
  const { data: students } = await adminClient
    .schema("admin")
    .from("students")
    .select("parent_id, profile_image_url, child_legal_name")
    .in("parent_id", allParentIds)
    .eq("is_deleted", false);

  const childPhotos: Record<string, string> = {};
  const childNamesMap: Record<string, string[]> = {};
  for (const s of students ?? []) {
    if (!s.parent_id) continue;
    if (s.profile_image_url && !childPhotos[s.parent_id]) {
      childPhotos[s.parent_id] = s.profile_image_url;
    }
    const firstName = (s.child_legal_name ?? "").split(" ")[0];
    if (firstName) {
      if (!childNamesMap[s.parent_id]) childNamesMap[s.parent_id] = [];
      childNamesMap[s.parent_id].push(firstName);
    }
  }

  return parents.map((p) => ({
    id: p.id,
    full_name: p.full_name,
    profile_image_url: p.profile_image_url ?? childPhotos[p.id] ?? null,
    role: p.role,
    child_grade: gradeMap[p.id] ?? null,
    child_names: childNamesMap[p.id] ?? [],
  }));
}

export async function uploadMessageImage(
  formData: FormData
): Promise<{ url: string } | { error: string }> {
  const supabase = await createServerSupabaseClient();
  const { data: { user }, error: authError } = await supabase.auth.getUser();
  if (authError || !user) {
    console.error("[uploadMessageImage] auth error:", authError);
    return { error: "Not authenticated" };
  }

  const file = formData.get("file") as File;
  const conversationId = formData.get("conversationId") as string;
  if (!file || !conversationId) {
    console.error("[uploadMessageImage] missing file or conversationId");
    return { error: "Missing fields" };
  }

  const timestamp = Date.now();
  const safeName = file.name.replace(/[^a-zA-Z0-9._-]/g, "_");
  const path = `${user.id}/${conversationId}/${timestamp}-${safeName}`;

  // Staff chats: private bucket, uploaded as the user so storage rules apply.
  // The path (not a link) is what gets saved on the message. Unknown kind =
  // stop, so a staff file can never fall through to the public bucket.
  const kind = await conversationKind(conversationId);
  if (!kind) return { error: "Conversation not found" };
  if (isStaffChatKind(kind)) {
    const { error } = await supabase.storage
      .from(STAFF_ATTACHMENTS_BUCKET)
      .upload(path, file, { contentType: file.type, upsert: false });
    return error ? { error: error.message } : { url: path };
  }

  // Use admin client to bypass RLS (same pattern as markMessagesRead)
  const adminClient = createAdminClient();
  const { error: uploadError } = await adminClient.storage
    .from("message-images")
    .upload(path, file, { contentType: file.type, upsert: false });

  if (uploadError) {
    console.error("[uploadMessageImage] storage upload error:", uploadError);
    return { error: uploadError.message };
  }

  const { data: { publicUrl } } = adminClient.storage
    .from("message-images")
    .getPublicUrl(path);

  console.log("[uploadMessageImage] success:", publicUrl);
  return { url: publicUrl };
}

export async function uploadMessageFile(
  formData: FormData
): Promise<{ url: string; name: string } | { error: string }> {
  const supabase = await createServerSupabaseClient();
  const { data: { user }, error: authError } = await supabase.auth.getUser();
  if (authError || !user) return { error: "Not authenticated" };

  const file = formData.get("file") as File;
  const conversationId = formData.get("conversationId") as string;
  if (!file || !conversationId) return { error: "Missing fields" };

  const timestamp = Date.now();
  const safeName = file.name.replace(/[^a-zA-Z0-9._-]/g, "_");
  const path = `${user.id}/${conversationId}/${timestamp}-${safeName}`;

  // Same rule as uploadMessageImage.
  const kind = await conversationKind(conversationId);
  if (!kind) return { error: "Conversation not found" };
  if (isStaffChatKind(kind)) {
    const { error } = await supabase.storage
      .from(STAFF_ATTACHMENTS_BUCKET)
      .upload(path, file, { contentType: file.type, upsert: false });
    return error ? { error: error.message } : { url: path, name: file.name };
  }

  const adminClient = createAdminClient();
  const { error: uploadError } = await adminClient.storage
    .from("message-files")
    .upload(path, file, { contentType: file.type, upsert: false });

  if (uploadError) {
    console.error("[uploadMessageFile] storage upload error:", uploadError);
    return { error: uploadError.message };
  }

  const { data: { publicUrl } } = adminClient.storage
    .from("message-files")
    .getPublicUrl(path);

  console.log("[uploadMessageFile] success:", publicUrl);
  return { url: publicUrl, name: file.name };
}

export async function markMessagesRead(conversationId: string, userId: string): Promise<void> {
  const caller = await getCaller();
  if (!caller || !(await callerCanActFor(caller, userId))) return;
  if (!(await callerCanAccessConversation(caller, conversationId))) return;

  // Staff groups track reading per person, so the database decides what to mark.
  if (isStaffChatKind(await conversationKind(conversationId))) {
    if (caller.id !== userId) return;
    const supabase = await createServerSupabaseClient();
    await supabase.rpc("mark_conversation_read", { p_conversation_id: conversationId });
    return;
  }

  const adminClient = createAdminClient();
  await adminClient
    .schema("messaging")
    .from("messages")
    .update({ read_at: new Date().toISOString() })
    .eq("conversation_id", conversationId)
    .neq("sender_id", userId)
    .is("read_at", null);
}

export type TeacherOrAdmin = {
  id: string;
  full_name: string;
  profile_image_url: string | null;
  role: string;
};

export type UserSearchResult = {
  id: string;
  full_name: string;
  profile_image_url: string | null;
  role: string;
};

export async function getTeachersAndAdmins(): Promise<TeacherOrAdmin[]> {
  if (!(await getCaller())) return [];

  const adminClient = createAdminClient();
  const { data, error } = await adminClient
    .schema("admin")
    .from("users")
    .select("id, full_name, profile_image_url, role")
    .in("role", ["teacher", "super_admin"])
    .eq("is_deleted", false);

  if (error) return [];
  return (data ?? [])
    .map((u) => ({
      id: u.id,
      full_name: u.full_name,
      profile_image_url: u.profile_image_url ?? null,
      role: u.role,
    }))
    .sort((a, b) => {
      if (a.role === "super_admin" && b.role !== "super_admin") return -1;
      if (a.role !== "super_admin" && b.role === "super_admin") return 1;
      return 0;
    });
}
