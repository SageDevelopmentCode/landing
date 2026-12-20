"use client";

import { TINT_PILL, type Tint } from "./status";

const AVATAR_TINTS: Tint[] = ["mint", "sky", "lav", "peach", "butter", "coral"];

/** First + last initial ("?" when there is no name). */
export function initialsOf(name: string | null | undefined): string {
  if (!name?.trim()) return "?";
  const parts = name.trim().split(/\s+/);
  if (parts.length === 1) return parts[0][0]?.toUpperCase() ?? "?";
  return ((parts[0][0] ?? "") + (parts[parts.length - 1][0] ?? "")).toUpperCase();
}

/** Stable pastel per record id, so a person keeps their colour across pages. */
export function avatarTint(id: string): Tint {
  let hash = 0;
  for (let i = 0; i < id.length; i++) hash = (hash * 31 + id.charCodeAt(i)) & 0xfffffff;
  return AVATAR_TINTS[hash % AVATAR_TINTS.length];
}

const SIZES = {
  sm: "h-8 w-8 text-[11px]",
  md: "h-11 w-11 text-sm",
  lg: "h-[72px] w-[72px] text-2xl",
} as const;

/**
 * Round person avatar: the photo when there is one, else initials on a pastel picked from `id`.
 * Decorative by default (the name is always printed next to it); pass `labelled` when it stands alone.
 */
export function PersonAvatar({
  id,
  name,
  src,
  size = "sm",
  labelled = false,
}: {
  id: string;
  name: string | null | undefined;
  src?: string | null;
  size?: keyof typeof SIZES;
  labelled?: boolean;
}) {
  const cls = `${SIZES[size]} shrink-0 rounded-full ring-2 ring-white`;
  if (src) {
    // eslint-disable-next-line @next/next/no-img-element
    return <img src={src} alt={labelled ? (name ?? "") : ""} className={`${cls} object-cover`} />;
  }
  return (
    <span
      className={`${cls} flex items-center justify-center font-extrabold ${TINT_PILL[avatarTint(id)]}`}
      aria-hidden={labelled ? undefined : true}
      role={labelled ? "img" : undefined}
      aria-label={labelled ? (name ?? undefined) : undefined}
    >
      {initialsOf(name)}
    </span>
  );
}
