"use server";

import { createServerSupabaseClient, createAdminClient } from "@/app/lib/supabase-server";
import { sendDiscordNotification, createErrorEmbed } from "@/app/lib/discord";
import { getCaller, callerCanActFor, type Caller } from "@/app/lib/action-auth";

export type ChannelWithMeta = {
  id: string;
  name: string;
  description: string | null;
  is_default: boolean;
  isMember: boolean;
  memberCount: number;
  lastMessage: { body: string; created_at: string; sender_id: string } | null;
  unreadCount: number;
  updated_at: string;
};

export type ReactionSummary = { emoji: string; count: number; reactedByMe: boolean };

export type ChannelMessageRow = {
  id: string;
  channel_id: string;
  sender_id: string;
  sender_name: string;
  sender_image_url: string | null;
  body: string;
  image_url: string | null;
  file_url: string | null;
  file_name: string | null;
  created_at: string;
  reactions: ReactionSummary[];
};

const DONT_INCLUDE_TAG = "Don't Include";

async function resolveEnrollmentUserId(
  adminClient: ReturnType<typeof createAdminClient>,
  userId: string
): Promise<string> {
  const { data: grant } = await adminClient
    .schema("parent_app")
    .from("dashboard_access_grants")
    .select("owner_id")
    .eq("grantee_id", userId)
    .eq("status", "active")
    .maybeSingle();

  return grant?.owner_id ?? userId;
}

async function isEligibleForDefaultChannel(
  adminClient: ReturnType<typeof createAdminClient>,
  userId: string
): Promise<boolean> {
  const { data: profile } = await adminClient
    .schema("admin")
    .from("users")
    .select("role")
    .eq("id", userId)
    .single();

  if (profile?.role !== "parent") return true;

  const enrollmentUserId = await resolveEnrollmentUserId(adminClient, userId);

  const { data: enrolled } = await adminClient
    .schema("parent_app")
    .from("applications")
    .select("admin_tags")
    .eq("user_id", enrollmentUserId)
    .eq("status", "enrolled");

  if (!enrolled?.length) return false;
  return enrolled.some((a) => !(a.admin_tags ?? []).includes(DONT_INCLUDE_TAG));
}

/** Same rule as the channel_messages_read RLS policy: members, or anyone for non-default channels. */
async function callerCanReadChannel(
  adminClient: ReturnType<typeof createAdminClient>,
  caller: Caller,
  channelId: string,
  asUserId: string
): Promise<boolean> {
  if (!channelId) return false;
  if (caller.isSuperAdmin) return true;
  const [{ data: ch }, { data: membership }] = await Promise.all([
    adminClient.schema("messaging").from("channels").select("is_default").eq("id", channelId).maybeSingle(),
    adminClient
      .schema("messaging")
      .from("channel_members")
      .select("user_id")
      .eq("channel_id", channelId)
      .in("user_id", [...new Set([caller.id, asUserId])])
      .limit(1),
  ]);
  if (!ch) return false;
  return !ch.is_default || (membership?.length ?? 0) > 0;
}

export async function getChannels(userId: string): Promise<ChannelWithMeta[]> {
  const caller = await getCaller();
  if (!caller || !(await callerCanActFor(caller, userId))) return [];

  const adminClient = createAdminClient();

  const { data, error } = await adminClient.rpc("get_channels_with_meta", {
    p_user_id: userId,
  });

  if (error) {
    console.error("[getChannels] rpc error:", error);
    void sendDiscordNotification(
      createErrorEmbed({
        context: "getChannels – get_channels_with_meta RPC",
        error: error.message,
        details: { userId },
      })
    ).catch(() => {});
    return [];
  }

  return (data ?? []).map((row: {
    channel_id: string;
    name: string;
    description: string | null;
    is_default: boolean;
    updated_at: string;
    is_member: boolean;
    member_count: number;
    last_message_body: string | null;
    last_message_created_at: string | null;
    last_message_sender_id: string | null;
    unread_count: number;
  }) => ({
    id: row.channel_id,
    name: row.name,
    description: row.description ?? null,
    is_default: row.is_default,
    updated_at: row.updated_at,
    isMember: row.is_member,
    memberCount: Number(row.member_count ?? 0),
    lastMessage: row.last_message_body
      ? {
          body: row.last_message_body,
          created_at: row.last_message_created_at!,
          sender_id: row.last_message_sender_id!,
        }
      : null,
    unreadCount: Number(row.unread_count ?? 0),
  }));
}

export async function ensureDefaultChannelMembership(userId: string): Promise<void> {
  const caller = await getCaller();
  if (!caller || !(await callerCanActFor(caller, userId))) return;

  const adminClient = createAdminClient();

  if (!(await isEligibleForDefaultChannel(adminClient, userId))) return;

  const { data: defaultChannels } = await adminClient
    .schema("messaging")
    .from("channels")
    .select("id")
    .eq("is_default", true);

  if (!defaultChannels?.length) return;

  await Promise.all(
    defaultChannels.map((ch) =>
      adminClient
        .schema("messaging")
        .from("channel_members")
        .upsert({ channel_id: ch.id, user_id: userId }, { onConflict: "channel_id,user_id", ignoreDuplicates: true })
    )
  );
}

export async function joinChannel(channelId: string, userId: string): Promise<boolean> {
  // Only join as yourself.
  const caller = await getCaller();
  if (!caller || caller.id !== userId) return false;

  const adminClient = createAdminClient();

  const { data: ch } = await adminClient
    .schema("messaging")
    .from("channels")
    .select("is_default")
    .eq("id", channelId)
    .single();

  if (ch?.is_default && !(await isEligibleForDefaultChannel(adminClient, userId))) {
    return false;
  }

  const { error } = await adminClient
    .schema("messaging")
    .from("channel_members")
    .upsert({ channel_id: channelId, user_id: userId }, { onConflict: "channel_id,user_id", ignoreDuplicates: true });
  if (error) console.error("[joinChannel] error:", error);
  return !error;
}

export async function leaveChannel(channelId: string, userId: string): Promise<boolean> {
  // Only leave as yourself (super admins remove people with removeChannelMember).
  const caller = await getCaller();
  if (!caller || caller.id !== userId) return false;

  const adminClient = createAdminClient();

  // Refuse to leave default channels
  const { data: ch } = await adminClient
    .schema("messaging")
    .from("channels")
    .select("is_default")
    .eq("id", channelId)
    .single();
  if (ch?.is_default) return false;

  const { error } = await adminClient
    .schema("messaging")
    .from("channel_members")
    .delete()
    .eq("channel_id", channelId)
    .eq("user_id", userId);
  if (error) console.error("[leaveChannel] error:", error);
  return !error;
}

export async function removeChannelMember(channelId: string, targetUserId: string): Promise<boolean> {
  const supabase = await createServerSupabaseClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return false;

  const adminClient = createAdminClient();

  const { data: caller } = await adminClient
    .schema("admin")
    .from("users")
    .select("role")
    .eq("id", user.id)
    .single();

  if (caller?.role !== "super_admin") {
    console.error("[removeChannelMember] unauthorized role:", caller?.role);
    return false;
  }

  const { data: target } = await adminClient
    .schema("admin")
    .from("users")
    .select("role")
    .eq("id", targetUserId)
    .single();

  if (target?.role !== "parent") {
    console.error("[removeChannelMember] target is not a parent:", target?.role);
    return false;
  }

  const { error } = await adminClient
    .schema("messaging")
    .from("channel_members")
    .delete()
    .eq("channel_id", channelId)
    .eq("user_id", targetUserId);

  if (error) console.error("[removeChannelMember] error:", error);
  return !error;
}

export async function getChannelMessages(channelId: string, userId: string): Promise<ChannelMessageRow[]> {
  const caller = await getCaller();
  if (!caller || !(await callerCanActFor(caller, userId))) return [];

  const adminClient = createAdminClient();
  if (!(await callerCanReadChannel(adminClient, caller, channelId, userId))) return [];

  const { data: msgs, error } = await adminClient
    .schema("messaging")
    .from("channel_messages")
    .select("id, channel_id, sender_id, body, image_url, file_url, file_name, created_at")
    .eq("channel_id", channelId)
    .order("created_at", { ascending: true });

  if (error || !msgs?.length) return [];

  const msgIds = msgs.map((m) => m.id);

  const [senderProfilesResult, reactionsResult] = await Promise.all([
    adminClient
      .schema("admin")
      .from("users")
      .select("id, full_name, profile_image_url")
      .in("id", [...new Set(msgs.map((m) => m.sender_id))]),
    adminClient
      .schema("messaging")
      .from("message_reactions")
      .select("message_id, user_id, emoji")
      .in("message_id", msgIds),
  ]);

  const senderMap = new Map(
    (senderProfilesResult.data ?? []).map((u) => [u.id, { full_name: u.full_name ?? "Unknown", profile_image_url: u.profile_image_url ?? null }])
  );

  const reactionsMap = buildReactionsMap(reactionsResult.data ?? [], userId);

  return msgs.map((m) => {
    const sender = senderMap.get(m.sender_id);
    return {
      id: m.id,
      channel_id: m.channel_id,
      sender_id: m.sender_id,
      sender_name: sender?.full_name ?? "Unknown",
      sender_image_url: sender?.profile_image_url ?? null,
      body: m.body,
      image_url: m.image_url ?? null,
      file_url: m.file_url ?? null,
      file_name: m.file_name ?? null,
      created_at: m.created_at,
      reactions: reactionsMap.get(m.id) ?? [],
    };
  });
}

function buildReactionsMap(
  rows: { message_id: string; user_id: string; emoji: string }[],
  userId: string
): Map<string, ReactionSummary[]> {
  const map = new Map<string, Map<string, { count: number; reactedByMe: boolean }>>();
  for (const row of rows) {
    if (!map.has(row.message_id)) map.set(row.message_id, new Map());
    const emojiMap = map.get(row.message_id)!;
    const existing = emojiMap.get(row.emoji) ?? { count: 0, reactedByMe: false };
    emojiMap.set(row.emoji, {
      count: existing.count + 1,
      reactedByMe: existing.reactedByMe || row.user_id === userId,
    });
  }
  const result = new Map<string, ReactionSummary[]>();
  for (const [msgId, emojiMap] of map.entries()) {
    result.set(msgId, [...emojiMap.entries()].map(([emoji, { count, reactedByMe }]) => ({ emoji, count, reactedByMe })));
  }
  return result;
}

export async function sendChannelMessage(
  channelId: string,
  body: string,
  imageUrl?: string,
  fileUrl?: string,
  fileName?: string
): Promise<ChannelMessageRow | null> {
  const supabase = await createServerSupabaseClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return null;

  const adminClient = createAdminClient();

  const { data, error } = await adminClient
    .schema("messaging")
    .from("channel_messages")
    .insert({
      channel_id: channelId,
      sender_id: user.id,
      body,
      ...(imageUrl ? { image_url: imageUrl } : {}),
      ...(fileUrl ? { file_url: fileUrl, file_name: fileName ?? "attachment" } : {}),
    })
    .select("id, channel_id, sender_id, body, image_url, file_url, file_name, created_at")
    .single();

  if (error || !data) {
    console.error("[sendChannelMessage] error:", error);
    return null;
  }

  await adminClient
    .schema("messaging")
    .from("channels")
    .update({ updated_at: new Date().toISOString() })
    .eq("id", channelId);

  const { data: profile } = await adminClient
    .schema("admin")
    .from("users")
    .select("full_name, profile_image_url")
    .eq("id", user.id)
    .single();

  return {
    id: data.id,
    channel_id: data.channel_id,
    sender_id: data.sender_id,
    sender_name: profile?.full_name ?? "Unknown",
    sender_image_url: profile?.profile_image_url ?? null,
    body: data.body,
    image_url: data.image_url ?? null,
    file_url: data.file_url ?? null,
    file_name: data.file_name ?? null,
    created_at: data.created_at,
    reactions: [],
  };
}

export async function markChannelRead(channelId: string, userId: string): Promise<void> {
  const caller = await getCaller();
  if (!caller || !(await callerCanActFor(caller, userId))) return;

  const adminClient = createAdminClient();
  await adminClient
    .schema("messaging")
    .from("channel_members")
    .update({ last_read_at: new Date().toISOString() })
    .eq("channel_id", channelId)
    .eq("user_id", userId);
}

export async function createChannel(
  name: string,
  description: string | null,
  creatorId: string
): Promise<string | null> {
  // Only staff, and only as themselves.
  const caller = await getCaller();
  if (!caller || caller.id !== creatorId) return null;

  const adminClient = createAdminClient();

  // Verify caller is teacher or admin
  const { data: profile } = await adminClient
    .schema("admin")
    .from("users")
    .select("role")
    .eq("id", creatorId)
    .single();

  if (!profile || !["teacher", "super_admin"].includes(profile.role ?? "")) {
    console.error("[createChannel] unauthorized role:", profile?.role);
    return null;
  }

  const { data: channel, error: chErr } = await adminClient
    .schema("messaging")
    .from("channels")
    .insert({ name: name.trim(), description: description?.trim() ?? null, created_by: creatorId })
    .select("id")
    .single();

  if (chErr || !channel) {
    console.error("[createChannel] insert error:", chErr);
    return null;
  }

  await adminClient
    .schema("messaging")
    .from("channel_members")
    .insert({ channel_id: channel.id, user_id: creatorId });

  return channel.id;
}

export async function uploadChannelImage(
  formData: FormData
): Promise<{ url: string } | { error: string }> {
  const supabase = await createServerSupabaseClient();
  const { data: { user }, error: authError } = await supabase.auth.getUser();
  if (authError || !user) return { error: "Not authenticated" };

  const file = formData.get("file") as File;
  const channelId = formData.get("channelId") as string;
  if (!file || !channelId) return { error: "Missing fields" };

  const timestamp = Date.now();
  const safeName = file.name.replace(/[^a-zA-Z0-9._-]/g, "_");
  const path = `${user.id}/channel-${channelId}/${timestamp}-${safeName}`;

  const adminClient = createAdminClient();
  const { error: uploadError } = await adminClient.storage
    .from("message-images")
    .upload(path, file, { contentType: file.type, upsert: false });

  if (uploadError) return { error: uploadError.message };

  const { data: { publicUrl } } = adminClient.storage
    .from("message-images")
    .getPublicUrl(path);

  return { url: publicUrl };
}

export async function uploadChannelFile(
  formData: FormData
): Promise<{ url: string; name: string } | { error: string }> {
  const supabase = await createServerSupabaseClient();
  const { data: { user }, error: authError } = await supabase.auth.getUser();
  if (authError || !user) return { error: "Not authenticated" };

  const file = formData.get("file") as File;
  const channelId = formData.get("channelId") as string;
  if (!file || !channelId) return { error: "Missing fields" };

  const timestamp = Date.now();
  const safeName = file.name.replace(/[^a-zA-Z0-9._-]/g, "_");
  const path = `${user.id}/channel-${channelId}/${timestamp}-${safeName}`;

  const adminClient = createAdminClient();
  const { error: uploadError } = await adminClient.storage
    .from("message-files")
    .upload(path, file, { contentType: file.type, upsert: false });

  if (uploadError) return { error: uploadError.message };

  const { data: { publicUrl } } = adminClient.storage
    .from("message-files")
    .getPublicUrl(path);

  return { url: publicUrl, name: file.name };
}

export type ChannelMember = {
  id: string;
  full_name: string;
  profile_image_url: string | null;
  role: string | null;
  children: { id: string; child_legal_name: string; profile_image_url: string | null }[];
};

export async function getChannelMembers(channelId: string): Promise<ChannelMember[]> {
  if (!channelId) return [];

  // Run as the signed-in user, not the service role, so get_channel_members
  // applies its own check: channel members, someone acting for a member
  // (dashboard grantee), or staff.
  const supabase = await createServerSupabaseClient();
  const { data, error } = await supabase.rpc("get_channel_members", { p_channel_id: channelId });
  if (error || !data) return [];
  return data as ChannelMember[];
}

export async function getSenderProfile(
  userId: string
): Promise<{ full_name: string; profile_image_url: string | null } | null> {
  if (!(await getCaller())) return null;

  const adminClient = createAdminClient();
  const { data } = await adminClient
    .schema("admin")
    .from("users")
    .select("full_name, profile_image_url")
    .eq("id", userId)
    .single();
  if (!data) return null;
  return { full_name: data.full_name ?? "Unknown", profile_image_url: data.profile_image_url ?? null };
}

export async function editChannelMessage(
  messageId: string,
  newBody: string
): Promise<boolean> {
  const supabase = await createServerSupabaseClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return false;

  const adminClient = createAdminClient();
  const { error } = await adminClient
    .schema("messaging")
    .from("channel_messages")
    .update({ body: newBody.trim() })
    .eq("id", messageId)
    .eq("sender_id", user.id);

  if (error) console.error("[editChannelMessage] error:", error);
  return !error;
}

export async function deleteChannelMessage(
  messageId: string
): Promise<boolean> {
  const supabase = await createServerSupabaseClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return false;

  const adminClient = createAdminClient();
  const { error } = await adminClient
    .schema("messaging")
    .from("channel_messages")
    .delete()
    .eq("id", messageId)
    .eq("sender_id", user.id);

  if (error) console.error("[deleteChannelMessage] error:", error);
  return !error;
}

export async function toggleReaction(
  messageId: string,
  emoji: string
): Promise<ReactionSummary[] | null> {
  const supabase = await createServerSupabaseClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return null;

  const adminClient = createAdminClient();

  const { data: existing } = await adminClient
    .schema("messaging")
    .from("message_reactions")
    .select("emoji")
    .eq("message_id", messageId)
    .eq("user_id", user.id)
    .eq("emoji", emoji)
    .maybeSingle();

  if (existing) {
    await adminClient
      .schema("messaging")
      .from("message_reactions")
      .delete()
      .eq("message_id", messageId)
      .eq("user_id", user.id)
      .eq("emoji", emoji);
  } else {
    await adminClient
      .schema("messaging")
      .from("message_reactions")
      .insert({ message_id: messageId, user_id: user.id, emoji });
  }

  return getReactionsForMessage(messageId, user.id);
}

export async function getReactionsForMessage(
  messageId: string,
  userId: string
): Promise<ReactionSummary[]> {
  if (!(await getCaller())) return [];

  const adminClient = createAdminClient();
  const { data } = await adminClient
    .schema("messaging")
    .from("message_reactions")
    .select("user_id, emoji")
    .eq("message_id", messageId);

  if (!data?.length) return [];

  const emojiMap = new Map<string, { count: number; reactedByMe: boolean }>();
  for (const row of data) {
    const existing = emojiMap.get(row.emoji) ?? { count: 0, reactedByMe: false };
    emojiMap.set(row.emoji, {
      count: existing.count + 1,
      reactedByMe: existing.reactedByMe || row.user_id === userId,
    });
  }
  return [...emojiMap.entries()].map(([emoji, { count, reactedByMe }]) => ({ emoji, count, reactedByMe }));
}
