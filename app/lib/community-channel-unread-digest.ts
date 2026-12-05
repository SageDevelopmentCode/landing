import type { SupabaseClient } from "@supabase/supabase-js";
import {
  createCommunityChannelDigestSentEmbed,
  sendDiscordNotification,
} from "@/app/lib/discord";
import { notifyPushDelivery } from "@/app/lib/push-email-discord-log";
import type {
  CommunityChannelDigestChannel,
  CommunityChannelDigestMessage,
} from "@/app/lib/community-channel-digest-types";
import { fetchSchoolYearEnrolledFamilies } from "@/app/lib/school-year-enrolled-families";
import { getHouseholdMembers } from "@/app/lib/parent-access";
import {
  buildCommunityChannelUnreadDigestEmail,
  sendZohoEmail,
} from "@/app/lib/zoho";

const MESSAGES_PER_CHANNEL = 8;

type ParentRow = {
  id: string;
  email: string | null;
  full_name: string | null;
};

type ChannelMetaRow = {
  channel_id: string;
  name: string;
  is_member: boolean;
  unread_count: number;
};

type ChannelMessageRow = {
  id: string;
  sender_id: string;
  body: string;
  image_url: string | null;
  file_url: string | null;
  file_name: string | null;
  created_at: string;
};

export type CommunityChannelDigestSentRow = {
  userId: string;
  parentName: string;
  parentEmail: string;
  channelNames: string[];
  messageCount: number;
  emailSent: boolean;
  emailSubject: string;
};

export type CommunityChannelDigestCronResult = {
  sent: number;
  skipped: number;
  errors: string[];
  digests: CommunityChannelDigestSentRow[];
};

function messagePreview(m: ChannelMessageRow): string {
  if (m.body?.trim()) return m.body.trim();
  if (m.image_url) return "📷 Shared a photo";
  if (m.file_url) return `📎 Shared ${m.file_name?.trim() || "an attachment"}`;
  return "New message";
}

function maxDigestMessageCreatedAt(
  channels: CommunityChannelDigestChannel[],
): string {
  let maxMs = 0;
  for (const ch of channels) {
    for (const m of ch.messages) {
      const t = new Date(m.createdAt).getTime();
      if (t > maxMs) maxMs = t;
    }
  }
  return maxMs > 0 ? new Date(maxMs).toISOString() : new Date().toISOString();
}

async function bumpLastReadForDigestedChannels(
  db: SupabaseClient,
  userId: string,
  channels: CommunityChannelDigestChannel[],
): Promise<string[]> {
  const warnings: string[] = [];

  for (const ch of channels) {
    if (ch.messages.length === 0) continue;

    let maxMs = 0;
    let maxIso = ch.messages[0].createdAt;
    for (const m of ch.messages) {
      const t = new Date(m.createdAt).getTime();
      if (t > maxMs) {
        maxMs = t;
        maxIso = m.createdAt;
      }
    }

    const { error } = await db
      .schema("messaging")
      .from("channel_members")
      .update({ last_read_at: maxIso })
      .eq("channel_id", ch.channelId)
      .eq("user_id", userId)
      .or(`last_read_at.is.null,last_read_at.lt.${maxIso}`);

    if (error) {
      warnings.push(
        `Failed to bump last_read_at for channel ${ch.channelId} (user ${userId}): ${error.message}`,
      );
    }
  }

  return warnings;
}

async function fetchLastDigestSentByUser(
  db: SupabaseClient,
  userIds: string[],
): Promise<Map<string, string>> {
  if (userIds.length === 0) return new Map();

  const { data, error } = await db.rpc(
    "get_last_community_channel_digest_sent",
    { p_user_ids: userIds },
  );

  if (error) throw new Error(error.message);

  const map = new Map<string, string>();
  for (const row of data ?? []) {
    map.set(row.user_id as string, row.sent_at as string);
  }
  return map;
}

async function buildDigestChannelsForUser(
  db: SupabaseClient,
  userId: string,
  lastSentAt: string | null,
  channelsWithUnread: ChannelMetaRow[],
  digestCutoffIso?: string,
): Promise<CommunityChannelDigestChannel[]> {
  const digestChannels: CommunityChannelDigestChannel[] = [];
  const cutoff = lastSentAt ?? "1970-01-01T00:00:00.000Z";

  for (const ch of channelsWithUnread) {
    const { data: membership } = await db
      .schema("messaging")
      .from("channel_members")
      .select("last_read_at")
      .eq("channel_id", ch.channel_id)
      .eq("user_id", userId)
      .maybeSingle();

    const lastReadAt = membership?.last_read_at as string | null;
    const readFloor = lastReadAt ?? "1970-01-01T00:00:00.000Z";
    const floorIso = new Date(
      Math.max(new Date(readFloor).getTime(), new Date(cutoff).getTime()),
    ).toISOString();

    let msgQuery = db
      .schema("messaging")
      .from("channel_messages")
      .select("id, sender_id, body, image_url, file_url, file_name, created_at")
      .eq("channel_id", ch.channel_id)
      .neq("sender_id", userId)
      .gt("created_at", floorIso);

    if (digestCutoffIso) {
      msgQuery = msgQuery.lte("created_at", digestCutoffIso);
    }

    const { data: msgs, error } = await msgQuery.order("created_at", {
      ascending: true,
    });

    if (error) throw new Error(error.message);

    const allUnread = (msgs ?? []) as ChannelMessageRow[];
    if (allUnread.length === 0) continue;

    const capped = allUnread.slice(0, MESSAGES_PER_CHANNEL);
    const senderIds = [...new Set(capped.map((m) => m.sender_id))];

    const { data: senders } = await db
      .schema("admin")
      .from("users")
      .select("id, full_name")
      .in("id", senderIds.length ? senderIds : ["00000000-0000-0000-0000-000000000000"]);

    const senderMap = new Map(
      (senders ?? []).map((u: { id: string; full_name: string | null }) => [
        u.id,
        u.full_name ?? "Someone",
      ]),
    );

    const messages: CommunityChannelDigestMessage[] = capped.map((m) => ({
      senderName: senderMap.get(m.sender_id) ?? "Someone",
      preview: messagePreview(m),
      createdAt: m.created_at,
    }));

    const unreadCount = Number(ch.unread_count ?? allUnread.length);
    const moreUnreadCount = Math.max(0, allUnread.length - capped.length);

    digestChannels.push({
      channelId: ch.channel_id,
      channelName: ch.name,
      unreadCount,
      messages,
      moreUnreadCount,
    });
  }

  return digestChannels;
}

export async function buildCommunityChannelDigestForUser(
  db: SupabaseClient,
  userId: string,
  lastSentAt: string | null,
  digestCutoffIso?: string,
): Promise<CommunityChannelDigestChannel[] | null> {
  const { data: meta, error } = await db.rpc("get_channels_with_meta", {
    p_user_id: userId,
  });

  if (error) throw new Error(error.message);

  const withUnread = ((meta ?? []) as ChannelMetaRow[]).filter(
    (row) => row.is_member && Number(row.unread_count ?? 0) > 0,
  );

  if (withUnread.length === 0) return null;

  const channels = await buildDigestChannelsForUser(
    db,
    userId,
    lastSentAt,
    withUnread,
    digestCutoffIso,
  );

  if (channels.length === 0) return null;

  return channels;
}

export async function maybeSendCommunityChannelUnreadDigests(
  db: SupabaseClient,
  now = new Date(),
): Promise<CommunityChannelDigestCronResult> {
  const families = await fetchSchoolYearEnrolledFamilies(db);
  const familyByParentId = new Map(
    families
      .filter((f) => f.parentId)
      .map((f) => [f.parentId, f] as const),
  );
  const ownerIds = [...familyByParentId.keys()];
  // Accounts an enrolled parent gave dashboard access to are channel members
  // too, so they get their own digest built from their own unread state.
  const households = await getHouseholdMembers(ownerIds);
  const granteeIds = [...households.values()]
    .flat()
    .filter((m) => !m.isOwner)
    .map((m) => m.userId);
  const eligibleUserIds = [...new Set([...ownerIds, ...granteeIds])];

  const result: CommunityChannelDigestCronResult = {
    sent: 0,
    skipped: 0,
    errors: [],
    digests: [],
  };

  if (eligibleUserIds.length === 0) return result;

  const [parentsRes, lastSentMap] = await Promise.all([
    db
      .schema("admin")
      .from("users")
      .select("id, email, full_name")
      .in("id", eligibleUserIds),
    fetchLastDigestSentByUser(db, eligibleUserIds),
  ]);

  if (parentsRes.error) throw new Error(parentsRes.error.message);

  const parentById = new Map(
    ((parentsRes.data ?? []) as ParentRow[]).map((p) => [p.id, p]),
  );

  for (const userId of eligibleUserIds) {
    const parent = parentById.get(userId);
    const family = familyByParentId.get(userId);
    const parentEmail = parent?.email ?? family?.parentEmail ?? null;
    const parentName =
      parent?.full_name ?? family?.parentName ?? "Parent";

    if (!parentEmail) {
      result.skipped += 1;
      result.errors.push(`No email for parent user ${userId}`);
      continue;
    }

    try {
      const lastSentAt = lastSentMap.get(userId) ?? null;
      const digestCutoffIso = new Date().toISOString();
      const channels = await buildCommunityChannelDigestForUser(
        db,
        userId,
        lastSentAt,
        digestCutoffIso,
      );

      if (!channels?.length) {
        result.skipped += 1;
        continue;
      }

      const messageCount = channels.reduce((s, c) => s + c.messages.length, 0);
      const { subject, content } = await buildCommunityChannelUnreadDigestEmail({
        parentFullName: parentName,
        channels,
      });

      const emailResult = await sendZohoEmail({
        toAddress: parentEmail,
        subject,
        content,
      });

      if (!emailResult.success) {
        result.errors.push(
          emailResult.error ?? `Failed to email ${parentEmail}`,
        );
        continue;
      }

      const digestWatermarkIso = maxDigestMessageCreatedAt(channels);

      const logRes = await db
        .schema("parent_app")
        .from("community_channel_digest_log")
        .insert({
          user_id: userId,
          message_count: messageCount,
          channel_ids: channels.map((c) => c.channelId),
          sent_at: digestWatermarkIso,
        });

      if (logRes.error) {
        result.errors.push(
          `[DEDUPE LOG FAILED] Email was sent to ${parentEmail} but community_channel_digest_log insert failed — next cron may repeat the same backlog: ${logRes.error.message}`,
        );
        continue;
      }

      const readBumpWarnings = await bumpLastReadForDigestedChannels(
        db,
        userId,
        channels,
      );
      result.errors.push(...readBumpWarnings);

      result.sent += 1;
      result.digests.push({
        userId,
        parentName,
        parentEmail,
        channelNames: channels.map((c) => c.channelName),
        messageCount,
        emailSent: true,
        emailSubject: subject,
      });
    } catch (err) {
      result.errors.push(
        err instanceof Error
          ? `${parentEmail}: ${err.message}`
          : `Unknown error for ${parentEmail}`,
      );
    }
  }

  if (result.digests.length > 0) {
    const familyWord = result.digests.length === 1 ? "family" : "families";
    const channelSummary = [
      ...new Set(
        result.digests.flatMap((d) =>
          d.channelNames.map((n) => n.split(" —")[0].trim()),
        ),
      ),
    ].join(", ");

    await notifyPushDelivery({
      source: "community_channel_digest",
      pushTitle: "Community unread digest",
      pushBody: `${result.digests.length} ${familyWord} · daily cron`,
      recipients: result.digests.map((d) => ({
        parentName: d.parentName,
        parentEmail: d.parentEmail,
        userId: d.userId,
        pushStatus: "skipped",
        skipReason: "email_only",
        emailStatus: d.emailSent ? "sent" : "failed",
        emailSubject: d.emailSubject,
      })),
      metadata: channelSummary ? { channelName: channelSummary } : undefined,
    });
  }

  if (result.digests.length > 0 || result.errors.length > 0) {
    const dateLabel = now.toLocaleDateString("en-US", {
      timeZone: "America/Chicago",
      weekday: "long",
      month: "long",
      day: "numeric",
      year: "numeric",
    });
    const embed = createCommunityChannelDigestSentEmbed({
      date: dateLabel,
      digests: result.digests,
      errors: result.errors,
    });
    await sendDiscordNotification(
      embed,
      process.env.DISCORD_REMINDERS_SENT_WEBHOOK_URL,
    );
  }

  return result;
}
