"use client";

import { useState, useRef, useEffect } from "react";
import { ChevronLeft, Eye, Paperclip, Users } from "lucide-react";
import PortalShell from "@/app/parent/_garden/PortalShell";
import { SearchField } from "@/app/admin/_garden/filters";
import { PersonAvatar } from "@/app/admin/_garden/avatar";
import { IconButton } from "@/app/parent/_garden/fields";
import { Spinner } from "@/app/parent/_garden/ui";
import {
  getConversationMessages,
  type ModerationConversation,
  type ModerationMessage,
  type ModerationParticipant,
} from "./actions";

// ── helpers ──────────────────────────────────────────────────────────────────

function formatTime(iso: string): string {
  const date = new Date(iso);
  const now = new Date();
  const diffDays = Math.floor((now.getTime() - date.getTime()) / 86400000);
  if (diffDays === 0) return date.toLocaleTimeString([], { hour: "numeric", minute: "2-digit" });
  if (diffDays === 1) return "Yesterday";
  if (diffDays < 7) return date.toLocaleDateString([], { weekday: "short" });
  return date.toLocaleDateString([], { month: "short", day: "numeric" });
}

function roleLabel(role: string | null): string {
  if (!role) return "";
  if (role === "super_admin") return "Admin";
  if (role === "teacher") return "Teacher";
  if (role === "parent") return "Parent";
  return role;
}

// ── sub-components ────────────────────────────────────────────────────────────

function Avatar({
  participant,
  size = "md",
}: {
  participant: ModerationParticipant;
  size?: "sm" | "md" | "lg";
}) {
  return (
    <PersonAvatar
      id={participant.id}
      name={participant.full_name}
      src={participant.profile_image_url}
      size={size === "lg" ? "md" : "sm"}
    />
  );
}

function AvatarPair({ p0, p1 }: { p0: ModerationParticipant; p1: ModerationParticipant }) {
  return (
    <div aria-hidden="true" className="relative h-11 w-12 shrink-0">
      <div className="absolute left-0 top-0">
        <Avatar participant={p0} size="sm" />
      </div>
      <div className="absolute bottom-0 right-0">
        <Avatar participant={p1} size="sm" />
      </div>
    </div>
  );
}

function AvatarStack({ participants }: { participants: ModerationParticipant[] }) {
  const shown = participants.slice(0, 3);
  const extra = participants.length - shown.length;

  return (
    <div aria-hidden="true" className="relative h-11 w-12 shrink-0">
      {shown.map((p, i) => (
        <div
          key={p.id}
          className="absolute"
          style={{ top: i === 1 ? 10 : 0, left: i * 8, zIndex: shown.length - i }}
        >
          <Avatar participant={p} size="sm" />
        </div>
      ))}
      {extra > 0 && (
        <div className="absolute bottom-0 right-0 z-10 flex h-5 min-w-5 items-center justify-center rounded-full bg-white px-1 text-[10px] font-extrabold text-[var(--sf-soft)] ring-1 ring-[var(--sf-ink)]/10">
          +{extra}
        </div>
      )}
    </div>
  );
}

const BUBBLE_TONES = [
  "bg-[var(--sf-mint)]/70",
  "bg-white ring-1 ring-[var(--sf-ink)]/[0.08]",
  "bg-[var(--sf-sky)]/45",
  "bg-[var(--sf-peach)]/45",
];

function bubbleToneForSender(senderId: string) {
  let hash = 0;
  for (let i = 0; i < senderId.length; i++) {
    hash = senderId.charCodeAt(i) + ((hash << 5) - hash);
  }
  return BUBBLE_TONES[Math.abs(hash) % BUBBLE_TONES.length];
}

function CountBubble({ count, label }: { count: number; label: string }) {
  return (
    <span className="flex h-5 min-w-5 shrink-0 items-center justify-center rounded-full bg-[var(--sf-cream)] px-1.5 text-[11px] font-extrabold text-[var(--sf-soft)] ring-1 ring-[var(--sf-ink)]/[0.08]">
      <span className="sr-only">{label}: </span>
      {count}
    </span>
  );
}

// ── main component ────────────────────────────────────────────────────────────

export function ModerationClient({
  initialConversations,
}: {
  initialConversations: ModerationConversation[];
}) {
  const [conversations] = useState<ModerationConversation[]>(initialConversations);
  const [activeId, setActiveId] = useState<string | null>(null);
  const [messages, setMessages] = useState<ModerationMessage[]>([]);
  const [loadingMessages, setLoadingMessages] = useState(false);
  const [search, setSearch] = useState("");
  const [mobileShowThread, setMobileShowThread] = useState(false);
  const messagesEndRef = useRef<HTMLDivElement>(null);

  const active = conversations.find((c) => c.id === activeId) ?? null;

  const filtered = conversations.filter((c) => {
    const q = search.toLowerCase();
    if (!q) return true;
    if (c.displayName.toLowerCase().includes(q)) return true;
    return c.participants.some((p) => p.full_name.toLowerCase().includes(q));
  });

  async function openConversation(id: string) {
    setActiveId(id);
    setMobileShowThread(true);
    setLoadingMessages(true);
    const msgs = await getConversationMessages(id);
    setMessages(msgs);
    setLoadingMessages(false);
  }

  useEffect(() => {
    if (messages.length) {
      messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
    }
  }, [messages]);

  // ── left panel ──────────────────────────────────────────────────────────────
  const LeftPanel = (
    <div
      className={`${mobileShowThread ? "hidden" : "flex"} min-h-0 w-full min-w-0 shrink-0 flex-col border-r border-[var(--sf-ink)]/[0.06] md:flex md:w-[340px]`}
    >
      {/* search */}
      <div className="shrink-0 p-3">
        <SearchField value={search} onChange={setSearch} placeholder="Search conversations…" label="Search conversations" />
      </div>

      {/* list */}
      <div className="min-h-0 flex-1 overflow-y-auto px-2 pb-2">
        {filtered.length === 0 ? (
          <div className="flex items-center justify-center px-4 py-8 text-sm font-semibold text-[var(--sf-soft)]">
            No conversations found
          </div>
        ) : (
          <ul className="flex flex-col gap-0.5" aria-label="Conversations">
            {filtered.map((c) => {
              const isActive = c.id === activeId;
              const preview = c.lastMessage?.body || (c.lastMessage ? "📎 Attachment" : "No messages yet");

              return (
                <li key={c.id}>
                  <button
                    type="button"
                    aria-current={isActive ? "true" : undefined}
                    onClick={() => openConversation(c.id)}
                    className={`flex w-full cursor-pointer items-center gap-3 rounded-[18px] px-3 py-3 text-left transition focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-[var(--sf-sky)] ${
                      isActive ? "bg-[var(--sf-mint)]/70" : "hover:bg-[var(--sf-cream)]"
                    }`}
                  >
                    {c.isGroup ? (
                      <AvatarStack participants={c.participants} />
                    ) : (
                      <AvatarPair p0={c.participants[0]} p1={c.participants[1]} />
                    )}

                    <span className="min-w-0 flex-1">
                      <span className="mb-0.5 flex items-center justify-between gap-2">
                        <span className="truncate text-sm font-extrabold">{c.displayName}</span>
                        {c.lastMessage && (
                          <span className="shrink-0 text-[11px] font-semibold text-[var(--sf-soft)]">
                            {formatTime(c.lastMessage.created_at)}
                          </span>
                        )}
                      </span>
                      <span className="flex items-center justify-between gap-2">
                        <span className="min-w-0 truncate text-xs text-[var(--sf-soft)]">
                          {c.isGroup
                            ? `Household · ${c.participants.length} members · ${preview}`
                            : preview}
                        </span>
                        {c.messageCount > 0 && <CountBubble count={c.messageCount} label="Messages" />}
                      </span>
                    </span>
                  </button>
                </li>
              );
            })}
          </ul>
        )}
      </div>
    </div>
  );

  // ── right panel ─────────────────────────────────────────────────────────────
  const RightPanel = (
    <div className={`${!mobileShowThread ? "hidden" : "flex"} min-h-0 min-w-0 flex-1 flex-col md:flex`}>
      {!active ? (
        <div className="flex flex-1 flex-col items-center justify-center gap-3 bg-[var(--sf-cream)]/50 px-6 text-center">
          <span className="flex h-14 w-14 items-center justify-center rounded-full bg-white text-[var(--sf-soft)] ring-1 ring-[var(--sf-ink)]/[0.06]">
            <Eye className="h-6 w-6" aria-hidden="true" />
          </span>
          <p className="text-sm font-semibold text-[var(--sf-soft)]">Select a conversation to view messages</p>
        </div>
      ) : (
        <>
          {/* thread header */}
          <div className="flex shrink-0 items-center gap-2.5 border-b border-[var(--sf-ink)]/[0.06] px-2 py-2.5 sm:px-4">
            {/* mobile back button */}
            <span className="md:hidden">
              <IconButton label="Back to conversations" onClick={() => setMobileShowThread(false)}>
                <ChevronLeft className="h-5 w-5" aria-hidden="true" />
              </IconButton>
            </span>

            <div className="flex shrink-0 items-center gap-1.5">
              {active.isGroup ? (
                <>
                  <AvatarStack participants={active.participants} />
                  <Users className="h-4 w-4 text-[var(--sf-soft)]" aria-hidden="true" />
                </>
              ) : (
                <span className="flex -space-x-2">
                  <Avatar participant={active.participants[0]} size="md" />
                  <Avatar participant={active.participants[1]} size="md" />
                </span>
              )}
            </div>

            <div className="min-w-0 flex-1">
              <h2 className="truncate text-[15px] font-extrabold">{active.displayName}</h2>
              <p className="truncate text-xs font-semibold text-[var(--sf-soft)]">
                {active.isGroup
                  ? `Household · ${active.participants.length} members · ${active.participants.map((p) => p.full_name).join(", ")}`
                  : `${roleLabel(active.participants[0].role)} · ${roleLabel(active.participants[1].role)}`}
                {" · "}
                {active.messageCount} {active.messageCount === 1 ? "message" : "messages"}
              </p>
            </div>

            {/* read-only badge */}
            <span className="hidden shrink-0 items-center gap-1.5 rounded-full bg-[var(--sf-butter)] px-3 py-1 text-xs font-extrabold text-[var(--sf-ink)] sm:inline-flex">
              <Eye className="h-3.5 w-3.5" aria-hidden="true" />
              Read-only
            </span>
          </div>

          {/* messages */}
          <div className="min-h-0 flex-1 overflow-y-auto bg-[var(--sf-cream)]/40 px-3 py-4 sm:px-5">
            {loadingMessages ? (
              <div className="flex h-full items-center justify-center">
                <Spinner />
              </div>
            ) : messages.length === 0 ? (
              <div className="flex h-full items-center justify-center text-sm font-semibold text-[var(--sf-soft)]">
                No messages in this conversation
              </div>
            ) : (
              <div className="space-y-4">
                {messages.map((msg, i) => {
                  const senderParticipant = active.participants.find(
                    (p) => p.id === msg.sender_id,
                  );
                  const senderForAvatar: ModerationParticipant = senderParticipant ?? {
                    id: msg.sender_id,
                    full_name: msg.sender_name,
                    role: null,
                    profile_image_url: msg.sender_image_url,
                  };
                  const bubble = bubbleToneForSender(msg.sender_id);

                  const prevMsg = messages[i - 1];
                  const showSenderLabel =
                    !prevMsg || prevMsg.sender_id !== msg.sender_id;

                  return (
                    <div key={msg.id}>
                      {showSenderLabel && (
                        <div className="mb-1 flex items-center gap-2">
                          <Avatar participant={senderForAvatar} size="sm" />
                          <span className="text-xs font-extrabold">{msg.sender_name}</span>
                          <span className="text-[11px] font-semibold text-[var(--sf-soft)]">
                            {formatTime(msg.created_at)}
                          </span>
                        </div>
                      )}

                      <div className="pl-10">
                        {/* image attachment */}
                        {msg.image_url && (
                          <div className="mb-1">
                            {/* eslint-disable-next-line @next/next/no-img-element */}
                            <img
                              src={msg.image_url}
                              alt="attachment"
                              className="max-h-[200px] max-w-full cursor-pointer rounded-[14px] object-contain"
                              onClick={() => window.open(msg.image_url!, "_blank")}
                            />
                          </div>
                        )}

                        {/* file attachment */}
                        {msg.file_url && (
                          <a
                            href={msg.file_url}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="mb-1 inline-flex max-w-full items-center gap-1.5 rounded-full bg-white px-3 py-1.5 text-xs font-bold text-[var(--sf-ink)] ring-1 ring-[var(--sf-ink)]/10 transition hover:bg-[var(--sf-cream)] focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-[var(--sf-sky)]"
                          >
                            <Paperclip className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                            <span className="truncate">{msg.file_name ?? "attachment"}</span>
                          </a>
                        )}

                        {/* text body */}
                        {msg.body && (
                          <div
                            className={`inline-block max-w-[92%] whitespace-pre-wrap break-words rounded-[18px] px-3.5 py-2 text-sm leading-relaxed sm:max-w-[80%] ${bubble}`}
                          >
                            {msg.body}
                          </div>
                        )}

                        {/* timestamp for non-label messages */}
                        {!showSenderLabel && (
                          <div className="mt-0.5 text-[11px] font-semibold text-[var(--sf-soft)]">
                            {formatTime(msg.created_at)}
                          </div>
                        )}
                      </div>
                    </div>
                  );
                })}
                <div ref={messagesEndRef} />
              </div>
            )}
          </div>
        </>
      )}
    </div>
  );

  return (
    <div className="-mx-4 flex min-h-0 flex-1 flex-col sm:-mx-6 lg:-mx-8">
      <PortalShell className="flex min-h-0 flex-1 flex-col">
        <div className="mx-auto flex min-h-0 w-full max-w-[1400px] flex-1 flex-col gap-4 px-3 pb-3 pt-4 sm:px-6 sm:pb-6 sm:pt-6">
          {/* header */}
          <div className="flex items-center gap-3 px-1">
            <h1 className="sf-display text-[2rem] leading-none sm:text-[2.4rem]">Message Monitor</h1>
            <CountBubble count={conversations.length} label="Conversations" />
          </div>

          <div className="flex min-h-[480px] flex-1 overflow-hidden rounded-[28px] bg-white shadow-[0_4px_0_0_rgba(43,42,38,0.06)] ring-1 ring-[var(--sf-ink)]/[0.06]">
            {LeftPanel}
            {RightPanel}
          </div>
        </div>
      </PortalShell>
    </div>
  );
}
