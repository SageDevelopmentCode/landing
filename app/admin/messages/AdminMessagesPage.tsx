"use client";

import { useState, useRef, useEffect, useCallback } from "react";
import { Send, ChevronLeft, ImageIcon, X, GraduationCap, Hash, Plus, Users, Lock, FileText } from "lucide-react";
import { createClient } from "@/app/lib/supabase-browser";
import PortalShell from "@/app/parent/_garden/PortalShell";
import AdminSheet from "@/app/admin/_garden/AdminSheet";
import { SearchField } from "@/app/admin/_garden/filters";
import { PersonAvatar } from "@/app/admin/_garden/avatar";
import { useNotify } from "@/app/admin/_garden/feedback";
import { Segmented } from "@/app/parent/_garden/tabs";
import { IconButton, inputCls } from "@/app/parent/_garden/fields";
import { Spinner, btnGhostSm, btnSageSm } from "@/app/parent/_garden/ui";
import {
  getConversations,
  getMessages,
  sendMessage,
  markMessagesRead,
  uploadMessageImage,
  type ConversationWithMeta,
  type MessageRow,
} from "@/app/parent/messages/actions";
import { getStudentsByParentId, getStudentById, type ChildInfo } from "./actions";
import {
  conversationTitle,
  conversationSubtitle,
  isGroupConversation,
} from "@/app/messages/conversation-display";
import { isPrivateAttachment, isStaffChatKind } from "@/app/messages/staff-chat";
import { mergeFetchedMessages } from "@/app/messages/merge-messages";
import {
  getChannels,
  ensureDefaultChannelMembership,
  createChannel,
  type ChannelWithMeta,
} from "@/app/messages/channel-actions";
import ChannelChatArea from "@/app/messages/components/ChannelChatArea";

function UserAvatar({ id, name, imageUrl, size = "md" }: { id: string; name: string; imageUrl: string | null; size?: "sm" | "md" }) {
  return <PersonAvatar id={id} name={name} src={imageUrl} size={size} />;
}

function GroupAvatar({ size = "md" }: { size?: "sm" | "md" }) {
  return (
    <span
      aria-hidden="true"
      className={`${size === "sm" ? "h-8 w-8" : "h-11 w-11"} flex shrink-0 items-center justify-center rounded-full bg-[var(--sf-mint)] text-[var(--sf-sage-deep)] ring-2 ring-white`}
    >
      <Users className="h-4 w-4" />
    </span>
  );
}

function UnreadBubble({ count }: { count: number }) {
  return (
    <span className="flex h-5 min-w-5 shrink-0 items-center justify-center rounded-full bg-[var(--sf-coral-deep)] px-1.5 text-[11px] font-extrabold text-white">
      <span className="sr-only">Unread: </span>
      {count}
    </span>
  );
}

function formatProgram(program: string | null): string {
  if (!program) return "—";
  const map: Record<string, string> = {
    summer_26: "Summer 2026",
    school_year_26_27: "School Year 26–27",
    both: "Summer + School Year",
    homeschool_drop_in: "Homeschool Drop-In",
    aftercare: "Aftercare",
    field_friday: "Field Friday",
  };
  return map[program] ?? program;
}

function formatTime(iso: string): string {
  const date = new Date(iso);
  const now = new Date();
  const diffDays = Math.floor((now.getTime() - date.getTime()) / 86400000);
  if (diffDays === 0) return date.toLocaleTimeString([], { hour: "numeric", minute: "2-digit" });
  if (diffDays === 1) return "Yesterday";
  if (diffDays < 7) return date.toLocaleDateString([], { weekday: "short" });
  return date.toLocaleDateString([], { month: "short", day: "numeric" });
}

export default function AdminMessagesPage({ userId }: { userId: string }) {
  return (
    <div className="-mx-4 flex min-h-0 flex-1 flex-col sm:-mx-6 lg:-mx-8">
      <PortalShell className="flex min-h-0 flex-1 flex-col">
        <AdminMessagesContent userId={userId} />
      </PortalShell>
    </div>
  );
}

function AdminMessagesContent({ userId }: { userId: string }) {
  const [conversations, setConversations] = useState<ConversationWithMeta[]>([]);
  const [activeId, setActiveId] = useState<string | null>(null);
  const [messages, setMessages] = useState<MessageRow[]>([]);
  const [search, setSearch] = useState("");
  const [draft, setDraft] = useState("");
  const [mobileShowChat, setMobileShowChat] = useState(false);
  const [loadingConvos, setLoadingConvos] = useState(true);
  const [loadingMessages, setLoadingMessages] = useState(false);
  const [sending, setSending] = useState(false);
  const [imageFile, setImageFile] = useState<File | null>(null);
  const [imagePreview, setImagePreview] = useState<string | null>(null);
  const [sendError, setSendError] = useState<string | null>(null);
  const [showChildInfo, setShowChildInfo] = useState(false);
  const [childInfoData, setChildInfoData] = useState<ChildInfo[]>([]);
  const [loadingChildInfo, setLoadingChildInfo] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  // Community channels
  const [activeTab, setActiveTab] = useState<"direct" | "community">("direct");
  const [channels, setChannels] = useState<ChannelWithMeta[]>([]);
  const [loadingChannels, setLoadingChannels] = useState(true);
  const [activeChannelId, setActiveChannelId] = useState<string | null>(null);
  const [showCreateChannel, setShowCreateChannel] = useState(false);
  const [newChannelName, setNewChannelName] = useState("");
  const [newChannelDesc, setNewChannelDesc] = useState("");
  const [creatingChannel, setCreatingChannel] = useState(false);

  const notify = useNotify();
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const active = conversations.find((c) => c.id === activeId) ?? null;
  const activeIsGroup = !!active && isGroupConversation(active);
  const activeChannel = channels.find((c) => c.id === activeChannelId) ?? null;

  useEffect(() => {
    getConversations(userId).then((data) => {
      setConversations(data);
      setLoadingConvos(false);
    });
  }, [userId]);

  useEffect(() => {
    ensureDefaultChannelMembership(userId).then(() => {
      getChannels(userId).then((data) => {
        setChannels(data);
        setLoadingChannels(false);
      });
    });
  }, [userId]);

  const handleCreateChannel = async () => {
    if (!newChannelName.trim() || creatingChannel) return;
    await createChannelWith(newChannelName, newChannelDesc);
  };

  const createChannelWith = async (name: string, desc: string) => {
    setCreatingChannel(true);
    const id = await createChannel(name, desc || null, userId);
    notify(id ? {} : { error: "The channel wasn't created." }, {
      success: `Channel created · #${name.trim()}`,
      error: `Couldn't create channel · #${name.trim()}`,
      retry: () => createChannelWith(name, desc),
    });
    if (id) {
      const updated = await getChannels(userId);
      setChannels(updated);
      setActiveChannelId(id);
      setActiveId(null);
      setMobileShowChat(true);
    }
    setNewChannelName("");
    setNewChannelDesc("");
    setShowCreateChannel(false);
    setCreatingChannel(false);
  };

  useEffect(() => {
    setShowChildInfo(false);
    setChildInfoData([]);
    if (!activeId) return;
    let cancelled = false;
    setLoadingMessages(true);
    getMessages(activeId).then((data) => {
      if (cancelled) return;
      setMessages((prev) => mergeFetchedMessages(prev, data, activeId));
      setLoadingMessages(false);
      markMessagesRead(activeId, userId);
      setConversations((prev) =>
        prev.map((c) => (c.id === activeId ? { ...c, unreadCount: 0 } : c))
      );
    });
    return () => { cancelled = true; };
  }, [activeId, userId]);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages]);

  useEffect(() => {
    if (!activeId) return;
    let stopped = false;
    const supabase = createClient();
    const channel = supabase
      .channel(`admin-messages:${activeId}`)
      .on(
        "postgres_changes",
        {
          event: "INSERT",
          schema: "messaging",
          table: "messages",
          filter: `conversation_id=eq.${activeId}`,
        },
        (payload) => {
          const newMsg = payload.new as MessageRow;
          setMessages((prev) => {
            if (prev.find((m) => m.id === newMsg.id)) return prev;
            return [...prev, newMsg];
          });
          // The live row has no sender name, and staff attachments need a link.
          if (newMsg.sender_id !== userId && (activeIsGroup || newMsg.image_url || newMsg.file_url)) {
            void getMessages(activeId).then((rows) => {
              if (!stopped && rows.length) {
                setMessages((prev) => mergeFetchedMessages(prev, rows, activeId));
              }
            });
          }
          setConversations((prev) =>
            prev.map((c) =>
              c.id === activeId
                ? {
                    ...c,
                    lastMessage: {
                      body: newMsg.body,
                      created_at: newMsg.created_at,
                      sender_id: newMsg.sender_id,
                    },
                    updated_at: newMsg.created_at,
                  }
                : c
            )
          );
          if (newMsg.sender_id !== userId) {
            markMessagesRead(activeId, userId);
          }
        }
      )
      .subscribe();

    return () => { stopped = true; supabase.removeChannel(channel); };
  }, [activeId, userId, activeIsGroup]);

  const handleImageSelect = useCallback(async (e: React.ChangeEvent<HTMLInputElement>) => {
    let file = e.target.files?.[0];
    if (!file) return;
    e.target.value = "";

    const isHeic =
      file.type === "image/heic" ||
      file.type === "image/heif" ||
      file.name.toLowerCase().endsWith(".heic") ||
      file.name.toLowerCase().endsWith(".heif");
    if (isHeic) {
      try {
        const heic2any = (await import("heic2any")).default;
        const converted = await heic2any({ blob: file, toType: "image/jpeg", quality: 0.85 });
        const blob = Array.isArray(converted) ? converted[0] : converted;
        const jpegName = file.name.replace(/\.(heic|heif)$/i, ".jpg");
        file = new File([blob], jpegName, { type: "image/jpeg" });
      } catch (err) {
        console.error("[handleImageSelect] HEIC conversion failed:", err);
        setSendError("Failed to convert HEIC image. Please try a JPEG or PNG.");
        return;
      }
    }

    setImageFile(file);
    setImagePreview(URL.createObjectURL(file));
  }, []);

  const deliver = useCallback(async (conversationId: string, body: string, imageUrl: string | undefined): Promise<void> => {
    const tempId = `temp-${Date.now()}`;
    const optimistic: MessageRow = {
      id: tempId,
      conversation_id: conversationId,
      sender_id: userId,
      body,
      created_at: new Date().toISOString(),
      read_at: null,
      image_url: imageUrl ?? null,
      file_url: null,
      file_name: null,
    };
    setMessages((prev) => [...prev, optimistic]);

    const saved = await sendMessage(conversationId, body, imageUrl);
    if (saved) {
      setMessages((prev) => {
        const deduped = prev.filter((m) => m.id !== saved.id);
        return deduped.map((m) => (m.id === tempId ? saved : m));
      });
      setConversations((prev) =>
        prev.map((c) =>
          c.id === conversationId
            ? {
                ...c,
                lastMessage: { body: saved.body, created_at: saved.created_at, sender_id: saved.sender_id },
                updated_at: saved.created_at,
              }
            : c
        )
      );
    } else {
      console.error("[handleSend] sendMessage returned null");
      setSendError("Failed to send message. Please try again.");
      setMessages((prev) => prev.filter((m) => m.id !== tempId));
      notify(null, {
        success: "",
        error: "Message not sent",
        retry: () => { setSendError(null); deliver(conversationId, body, imageUrl); },
      });
    }
  }, [userId, notify]);

  const handleSend = useCallback(async () => {
    if ((!draft.trim() && !imageFile) || !activeId || sending) return;
    const body = draft.trim();
    setDraft("");
    setSendError(null);
    setSending(true);

    let imageUrl: string | undefined;
    if (imageFile) {
      const fd = new FormData();
      fd.append("file", imageFile);
      fd.append("conversationId", activeId);
      const result = await uploadMessageImage(fd);
      if ("url" in result) {
        imageUrl = result.url;
      } else {
        console.error("[handleSend] image upload failed:", result.error);
        setSendError(`Image upload failed: ${result.error}`);
        notify({ error: result.error }, { success: "", error: "Image upload failed" });
        setSending(false);
        return;
      }
      setImageFile(null);
      setImagePreview(null);
    }

    await deliver(activeId, body, imageUrl);
    setSending(false);
  }, [draft, imageFile, activeId, sending, deliver, notify]);

  const handleViewChild = async () => {
    if (!active) return;
    if (childInfoData.length > 0) { setShowChildInfo(true); return; }
    setLoadingChildInfo(true);
    setShowChildInfo(true);
    if (isGroupConversation(active) && active.studentId) {
      const student = await getStudentById(active.studentId);
      setChildInfoData(student ? [student] : []);
    } else if (active.otherUser?.id) {
      const data = await getStudentsByParentId(active.otherUser.id);
      setChildInfoData(data);
    } else {
      setChildInfoData([]);
    }
    setLoadingChildInfo(false);
  };

  const filtered = conversations.filter((c) =>
    conversationTitle(c).toLowerCase().includes(search.toLowerCase()),
  );

  const totalUnread = conversations.reduce((sum, c) => sum + c.unreadCount, 0);
  const channelUnread = channels.reduce((s, c) => s + c.unreadCount, 0);

  const listRow = (selected: boolean) =>
    `relative flex w-full cursor-pointer items-start gap-3 rounded-[18px] px-3 py-3 text-left transition focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-[var(--sf-sky)] ${
      selected ? "bg-[var(--sf-mint)]/70" : "hover:bg-[var(--sf-cream)]"
    }`;

  const centered = (children: React.ReactNode) => (
    <div className="flex items-center justify-center px-4 py-10 text-center text-sm font-semibold text-[var(--sf-soft)]">{children}</div>
  );

  return (
    <>
      <div className="mx-auto flex min-h-0 w-full max-w-[1400px] flex-1 flex-col gap-4 px-3 pb-3 pt-4 sm:px-6 sm:pb-6 sm:pt-6">
          {/* Page header */}
          <div className="flex items-center gap-3 px-1">
            <h1 className="sf-display text-[2rem] leading-none sm:text-[2.4rem]">Messages</h1>
            {totalUnread > 0 && <UnreadBubble count={totalUnread} />}
          </div>

          {/* Split panel */}
          <div className="flex min-h-[480px] flex-1 overflow-hidden rounded-[28px] bg-white shadow-[0_4px_0_0_rgba(43,42,38,0.06)] ring-1 ring-[var(--sf-ink)]/[0.06]">
            {/* Conversation list */}
            <div
              className={`min-h-0 w-full flex-col overflow-hidden border-r border-[var(--sf-ink)]/[0.06] md:flex md:w-[340px] md:shrink-0 xl:w-[360px] ${mobileShowChat ? "hidden" : "flex"}`}
            >
              {/* Tabs */}
              <div className="shrink-0 p-3 pb-0">
                <Segmented
                  label="Message lists"
                  fullWidth
                  className="[&_button]:whitespace-nowrap [&_button]:px-3"
                  value={activeTab}
                  onChange={setActiveTab}
                  options={[
                    {
                      value: "direct",
                      label: "Direct Messages",
                      badge: activeTab !== "direct" && totalUnread > 0 ? totalUnread : null,
                      badgeLabel: "unread",
                    },
                    {
                      value: "community",
                      label: "Community",
                      badge: activeTab !== "community" && channelUnread > 0 ? channelUnread : null,
                      badgeLabel: "unread",
                    },
                  ]}
                />
              </div>

              {activeTab === "direct" ? (
                <>
                  {/* Search */}
                  <div className="shrink-0 p-3">
                    <SearchField value={search} onChange={setSearch} placeholder="Search conversations..." label="Search conversations" />
                  </div>

                  {/* DM List */}
                  <div className="min-h-0 flex-1 overflow-y-auto px-2 pb-2">
                    {loadingConvos ? (
                      centered(<Spinner />)
                    ) : filtered.length === 0 ? (
                      centered(search ? "No conversations found" : "No messages yet")
                    ) : (
                      <ul className="flex flex-col gap-0.5" aria-label="Conversations">
                        {filtered.map((convo) => (
                          <li key={convo.id}>
                            <button
                              type="button"
                              aria-current={convo.id === activeId ? "true" : undefined}
                              onClick={() => { setActiveId(convo.id); setActiveChannelId(null); setMobileShowChat(true); }}
                              className={listRow(convo.id === activeId)}
                            >
                              {isGroupConversation(convo) ? (
                                <GroupAvatar />
                              ) : convo.otherUser ? (
                                <UserAvatar id={convo.otherUser.id} name={convo.otherUser.full_name} imageUrl={convo.otherUser.profile_image_url} />
                              ) : (
                                <GroupAvatar />
                              )}
                              <span className="min-w-0 flex-1">
                                <span className="flex items-center justify-between gap-2">
                                  <span className="truncate text-sm font-extrabold">{conversationTitle(convo)}</span>
                                  {convo.lastMessage && (
                                    <span className="shrink-0 text-[11px] font-semibold text-[var(--sf-soft)]">
                                      {formatTime(convo.lastMessage.created_at)}
                                    </span>
                                  )}
                                </span>
                                {isStaffChatKind(convo.kind) && (
                                  <span className="flex items-center gap-1 text-[11px] font-semibold text-[var(--sf-soft)]">
                                    <Lock className="h-3 w-3" aria-hidden="true" />
                                    {conversationSubtitle(convo)}
                                  </span>
                                )}
                                <span className="mt-0.5 flex items-center gap-2">
                                  <span className={`min-w-0 flex-1 truncate text-xs ${convo.unreadCount > 0 ? "font-bold text-[var(--sf-ink)]" : "text-[var(--sf-soft)]"}`}>
                                    {convo.lastMessage?.body ?? "No messages yet"}
                                  </span>
                                  {convo.unreadCount > 0 && <UnreadBubble count={convo.unreadCount} />}
                                </span>
                              </span>
                            </button>
                          </li>
                        ))}
                      </ul>
                    )}
                  </div>
                </>
              ) : (
                /* Community tab */
                <div className="flex min-h-0 flex-1 flex-col">
                  <div className="shrink-0 p-3">
                    <button type="button" onClick={() => setShowCreateChannel(true)} className={`${btnGhostSm} w-full`}>
                      <Plus className="h-4 w-4" aria-hidden="true" />
                      New Channel
                    </button>
                  </div>

                  {showCreateChannel && (
                    <div className="mx-3 mb-3 flex shrink-0 flex-col gap-2 rounded-[20px] bg-[var(--sf-cream)] p-3">
                      <input
                        autoFocus
                        type="text"
                        placeholder="Channel name"
                        aria-label="Channel name"
                        value={newChannelName}
                        onChange={(e) => setNewChannelName(e.target.value)}
                        onKeyDown={(e) => { if (e.key === "Enter") handleCreateChannel(); if (e.key === "Escape") setShowCreateChannel(false); }}
                        className={`${inputCls} !min-h-11 !py-2 !text-sm`}
                      />
                      <input
                        type="text"
                        placeholder="Description (optional)"
                        aria-label="Description (optional)"
                        value={newChannelDesc}
                        onChange={(e) => setNewChannelDesc(e.target.value)}
                        onKeyDown={(e) => { if (e.key === "Enter") handleCreateChannel(); }}
                        className={`${inputCls} !min-h-11 !py-2 !text-sm`}
                      />
                      <div className="flex gap-2">
                        <button
                          type="button"
                          onClick={handleCreateChannel}
                          disabled={!newChannelName.trim() || creatingChannel}
                          className={`${btnSageSm} flex-1`}
                        >
                          {creatingChannel ? "Creating..." : "Create"}
                        </button>
                        <button
                          type="button"
                          onClick={() => { setShowCreateChannel(false); setNewChannelName(""); setNewChannelDesc(""); }}
                          className={`${btnGhostSm} flex-1`}
                        >
                          Cancel
                        </button>
                      </div>
                    </div>
                  )}

                  <div className="min-h-0 flex-1 overflow-y-auto px-2 pb-2">
                    {loadingChannels ? (
                      centered(<Spinner />)
                    ) : channels.length === 0 ? (
                      centered("No channels yet")
                    ) : (
                      <ul className="flex flex-col gap-0.5" aria-label="Channels">
                        {channels.map((ch) => (
                          <li key={ch.id}>
                            <button
                              type="button"
                              aria-current={ch.id === activeChannelId ? "true" : undefined}
                              onClick={() => { setActiveChannelId(ch.id); setActiveId(null); setMobileShowChat(true); }}
                              className={listRow(ch.id === activeChannelId)}
                            >
                              <span aria-hidden="true" className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-[var(--sf-sage-deep)] text-white ring-2 ring-white">
                                <Hash className="h-4 w-4" />
                              </span>
                              <span className="min-w-0 flex-1">
                                <span className="flex items-center justify-between gap-2">
                                  <span className="truncate text-sm font-extrabold">{ch.name}</span>
                                  <span className="flex shrink-0 items-center gap-1.5">
                                    {ch.lastMessage && (
                                      <span className="text-[11px] font-semibold text-[var(--sf-soft)]">{formatTime(ch.lastMessage.created_at)}</span>
                                    )}
                                    {!ch.isMember && (
                                      <span className="rounded-full px-2 py-0.5 text-[11px] font-extrabold text-[var(--sf-sage-deep)] ring-1 ring-[var(--sf-sage)]/50">
                                        Join
                                      </span>
                                    )}
                                  </span>
                                </span>
                                <span className="block text-[11px] font-semibold text-[var(--sf-soft)]">{ch.memberCount} member{ch.memberCount !== 1 ? "s" : ""}</span>
                                <span className="mt-0.5 flex items-center gap-2">
                                  <span className="min-w-0 flex-1 truncate text-xs text-[var(--sf-soft)]">
                                    {ch.lastMessage?.body ?? "No messages yet"}
                                  </span>
                                  {ch.isMember && ch.unreadCount > 0 && <UnreadBubble count={ch.unreadCount} />}
                                </span>
                              </span>
                            </button>
                          </li>
                        ))}
                      </ul>
                    )}
                  </div>
                </div>
              )}
            </div>

            {/* Chat area */}
            <div className={`relative min-h-0 flex-1 flex-col overflow-hidden md:flex ${mobileShowChat ? "flex" : "hidden"}`}>
              {activeChannel ? (
                <ChannelChatArea
                  channel={activeChannel}
                  userId={userId}
                  userRole="super_admin"
                  onBack={() => { setActiveChannelId(null); setMobileShowChat(false); }}
                  onMembershipChange={(channelId, isMember) => {
                    setChannels((prev) => prev.map((c) => c.id === channelId ? { ...c, isMember } : c));
                  }}
                  onMessageSent={(channelId, lastMsg) => {
                    setChannels((prev) => prev.map((c) => c.id === channelId ? { ...c, lastMessage: lastMsg, unreadCount: 0 } : c));
                  }}
                  onMemberRemoved={(channelId) => {
                    setChannels((prev) => prev.map((c) => c.id === channelId ? { ...c, memberCount: Math.max(0, c.memberCount - 1) } : c));
                  }}
                  adminStyle
                />
              ) : !active ? (
                <div className="flex flex-1 flex-col items-center justify-center gap-2 bg-[var(--sf-cream)]/50 px-6 text-center">
                  <span className="text-4xl" aria-hidden="true">💬</span>
                  <p className="text-sm font-semibold text-[var(--sf-soft)]">Select a conversation to view messages</p>
                </div>
              ) : (
                <>
                  {/* Chat header */}
                  <div className="flex shrink-0 items-center gap-2.5 border-b border-[var(--sf-ink)]/[0.06] px-2 py-2 sm:px-4">
                    <span className="md:hidden">
                      <IconButton label="Back to conversations" onClick={() => setMobileShowChat(false)}>
                        <ChevronLeft className="h-5 w-5" aria-hidden="true" />
                      </IconButton>
                    </span>
                    {isGroupConversation(active) ? (
                      <GroupAvatar size="sm" />
                    ) : active.otherUser ? (
                      <UserAvatar id={active.otherUser.id} name={active.otherUser.full_name} imageUrl={active.otherUser.profile_image_url} size="sm" />
                    ) : (
                      <GroupAvatar size="sm" />
                    )}
                    <div className="min-w-0 flex-1">
                      <h2 className="truncate text-[15px] font-extrabold">{conversationTitle(active)}</h2>
                      {isStaffChatKind(active.kind) && (
                        <p className="flex items-center gap-1 text-xs font-semibold text-[var(--sf-soft)]">
                          <Lock className="h-3 w-3" aria-hidden="true" />
                          {conversationSubtitle(active)}
                        </p>
                      )}
                    </div>
                    {(isGroupConversation(active) && active.studentId) || active.otherUser?.role === "parent" ? (
                      <button type="button" onClick={handleViewChild} className={`${btnGhostSm} shrink-0`}>
                        <GraduationCap className="h-4 w-4" aria-hidden="true" />
                        View Child
                      </button>
                    ) : null}
                  </div>

                  {/* Messages */}
                  <div className="min-h-0 flex-1 space-y-3 overflow-y-auto bg-[var(--sf-cream)]/40 px-3 py-4 sm:px-5" aria-live="polite">
                    {loadingMessages ? (
                      centered(<Spinner />)
                    ) : messages.length === 0 ? (
                      centered("No messages yet")
                    ) : (
                      messages.map((msg) => {
                        const fromMe = msg.sender_id === userId;
                        return (
                          <div key={msg.id} className={`flex ${fromMe ? "justify-end" : "justify-start"}`}>
                            <div
                              className={`max-w-[85%] break-words rounded-[20px] px-4 py-2.5 text-sm leading-relaxed sm:max-w-[75%] ${
                                fromMe
                                  ? "rounded-br-[6px] bg-[var(--sf-sage-deep)] text-white"
                                  : "rounded-bl-[6px] bg-white text-[var(--sf-ink)] ring-1 ring-[var(--sf-ink)]/[0.06]"
                              }`}
                            >
                              {activeIsGroup && !fromMe && msg.sender_name && (
                                <p className="mb-0.5 text-xs font-extrabold text-[var(--sf-sage-deep)]">{msg.sender_name}</p>
                              )}
                              {msg.file_url && !isPrivateAttachment(msg.file_url) && (
                                <a
                                  href={msg.file_url}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  className="mb-1 flex min-h-11 items-center gap-2 font-bold underline underline-offset-2"
                                >
                                  <FileText className="h-4 w-4 shrink-0" aria-hidden="true" />
                                  <span className="truncate">{msg.file_name ?? "Attachment"}</span>
                                </a>
                              )}
                              {msg.image_url && !isPrivateAttachment(msg.image_url) && (
                                // eslint-disable-next-line @next/next/no-img-element
                                <img
                                  src={msg.image_url}
                                  alt="attachment"
                                  className="mb-1 max-h-60 max-w-full cursor-pointer rounded-[14px] object-cover"
                                  onClick={() => window.open(msg.image_url!, "_blank")}
                                />
                              )}
                              {msg.body && <p className="whitespace-pre-wrap">{msg.body}</p>}
                              <p className={`mt-1 text-[10px] font-semibold ${fromMe ? "text-white/70" : "text-[var(--sf-soft)]"}`}>
                                {formatTime(msg.created_at)}
                              </p>
                            </div>
                          </div>
                        );
                      })
                    )}
                    <div ref={messagesEndRef} />
                  </div>

                  {/* Input */}
                  <div className="shrink-0 border-t border-[var(--sf-ink)]/[0.06] bg-white">
                    {sendError && (
                      <p role="alert" className="px-4 pt-2 text-xs font-bold text-[var(--sf-coral-deep)]">{sendError}</p>
                    )}
                    {imagePreview && (
                      <div className="flex items-center gap-2 px-4 pt-3">
                        <div className="relative">
                          {/* eslint-disable-next-line @next/next/no-img-element */}
                          <img src={imagePreview} alt="preview" className="h-16 w-16 rounded-[14px] object-cover ring-1 ring-[var(--sf-ink)]/10" />
                          <button
                            type="button"
                            aria-label="Remove image"
                            onClick={() => { setImageFile(null); setImagePreview(null); }}
                            className="absolute -right-2 -top-2 flex h-7 w-7 cursor-pointer items-center justify-center rounded-full bg-white text-[var(--sf-soft)] shadow ring-1 ring-[var(--sf-ink)]/10"
                          >
                            <X className="h-3.5 w-3.5" aria-hidden="true" />
                          </button>
                        </div>
                      </div>
                    )}
                    <div className="flex items-center gap-1.5 px-2 py-2.5 sm:px-3">
                      <input
                        ref={fileInputRef}
                        type="file"
                        accept="image/*,.heic,.heif"
                        className="hidden"
                        onChange={handleImageSelect}
                      />
                      <IconButton label="Attach an image" onClick={() => fileInputRef.current?.click()}>
                        <ImageIcon className="h-5 w-5" aria-hidden="true" />
                      </IconButton>
                      <input
                        type="text"
                        placeholder="Type a reply..."
                        aria-label="Type a reply"
                        value={draft}
                        onChange={(e) => setDraft(e.target.value)}
                        onKeyDown={(e) => {
                          if (e.key === "Enter" && !e.shiftKey) {
                            e.preventDefault();
                            handleSend();
                          }
                        }}
                        className={`${inputCls} !min-h-11 min-w-0 flex-1 !rounded-full !py-2 !text-sm`}
                      />
                      <button
                        type="button"
                        aria-label="Send"
                        onClick={handleSend}
                        disabled={(!draft.trim() && !imageFile) || sending}
                        className="flex h-11 w-11 shrink-0 cursor-pointer items-center justify-center rounded-full bg-[var(--sf-sage-deep)] text-white shadow-[0_3px_0_0_rgba(43,42,38,0.2)] transition hover:bg-[var(--sf-sage)] focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-[var(--sf-sky)] disabled:cursor-not-allowed disabled:opacity-50"
                      >
                        {sending ? <Spinner /> : <Send className="h-4 w-4" aria-hidden="true" />}
                      </button>
                    </div>
                  </div>
                </>
              )}
            </div>
          </div>
        </div>

        {/* Child info */}
        <AdminSheet
          isOpen={showChildInfo}
          onClose={() => setShowChildInfo(false)}
          title="Child Info"
          icon="🎒"
          note={active ? conversationTitle(active) : undefined}
        >
          {loadingChildInfo ? (
            centered(<Spinner />)
          ) : childInfoData.length === 0 ? (
            centered("No students found")
          ) : (
            <ul className="flex flex-col gap-2.5">
              {childInfoData.map((child) => (
                <li key={child.id} className="flex items-start gap-3 rounded-[20px] bg-white p-4 ring-1 ring-[var(--sf-ink)]/[0.06]">
                  <PersonAvatar id={child.id} name={child.child_legal_name ?? "?"} src={child.profile_image_url} size="md" />
                  <div className="min-w-0">
                    <p className="truncate text-[15px] font-extrabold">{child.child_legal_name ?? "—"}</p>
                    {child.child_grade && (
                      <p className="mt-0.5 text-sm font-semibold text-[var(--sf-soft)]">Grade: {child.child_grade}</p>
                    )}
                    {child.program && (
                      <p className="mt-0.5 text-sm font-semibold text-[var(--sf-soft)]">
                        {formatProgram(child.program)}
                        {child.program === "homeschool_drop_in" && child.drop_in_program && (
                          <span className="font-normal"> · {formatProgram(child.drop_in_program)}</span>
                        )}
                      </p>
                    )}
                  </div>
                </li>
              ))}
            </ul>
          )}
        </AdminSheet>
    </>
  );
}
