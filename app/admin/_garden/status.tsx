"use client";

import type { ReactNode } from "react";
import type { LeadStatus } from "@/app/types/lead-status";
import type { HomeTint } from "@/app/parent/_garden/ui";

/**
 * Garden tints for admin statuses and tags. Labels never change: a tint only colours the pill,
 * and every pill shows its text (status is never colour alone).
 */
export type Tint = HomeTint;

export const TINT_PILL: Record<Tint, string> = {
  coral: "bg-[var(--sf-coral)]/25 text-[var(--sf-coral-deep)]",
  butter: "bg-[var(--sf-butter)] text-[#7a5b00]",
  sky: "bg-[var(--sf-sky)] text-[#2d5d86]",
  lav: "bg-[var(--sf-lav)] text-[#6b3f86]",
  mint: "bg-[var(--sf-mint)] text-[var(--sf-sage-deep)]",
  peach: "bg-[var(--sf-peach)] text-[#a2552e]",
};

export const TINT_DOT: Record<Tint, string> = {
  coral: "bg-[var(--sf-coral-deep)]",
  butter: "bg-[#e0b400]",
  sky: "bg-[#5b9bd5]",
  lav: "bg-[#a77bc4]",
  mint: "bg-[var(--sf-sage)]",
  peach: "bg-[#e08a5a]",
};

/** Hex values for callers that still style inline (legacy pages). */
export const TINT_HEX: Record<Tint, { bg: string; text: string; border: string }> = {
  coral: { bg: "#fbe1dd", text: "#c4584c", border: "#f29a8f" },
  butter: { bg: "#ffe58a", text: "#7a5b00", border: "#f0cf5a" },
  sky: { bg: "#cfe6fb", text: "#2d5d86", border: "#a9cff2" },
  lav: { bg: "#e8d8f1", text: "#6b3f86", border: "#d2b8e3" },
  mint: { bg: "#cdeed5", text: "#4a6354", border: "#a6dbb3" },
  peach: { bg: "#ffdcc7", text: "#a2552e", border: "#f8bf9e" },
};

export const LEAD_STATUS_TINT: Record<LeadStatus, Tint> = {
  enrolled: "mint",
  enrollment_offered: "mint",
  application_submitted: "peach",
  application_sent: "peach",
  contacted: "sky",
  emailed: "sky",
  new_inquiry: "butter",
  not_contacted: "butter",
  on_hold: "butter",
  waitlist: "lav",
  nurture: "lav",
  not_fit: "coral",
  lost: "coral",
};

const TAG_TINTS: Tint[] = ["sky", "mint", "peach", "lav", "coral", "butter"];

/** Stable tint per tag name (same hash the old TagEditor colours used). */
export function tagTint(tag: string): Tint {
  let hash = 0;
  for (let i = 0; i < tag.length; i++) hash = tag.charCodeAt(i) + ((hash << 5) - hash);
  return TAG_TINTS[Math.abs(hash) % TAG_TINTS.length];
}

/** Text pill for a status. `dot` adds a small leading dot. */
export function StatusPill({
  tint,
  children,
  dot = false,
  size = "sm",
  className = "",
}: {
  tint: Tint;
  children: ReactNode;
  dot?: boolean;
  size?: "xs" | "sm";
  className?: string;
}) {
  return (
    <span
      className={`inline-flex max-w-full items-center gap-1.5 whitespace-nowrap rounded-full font-extrabold ${
        size === "xs" ? "px-2 py-0.5 text-[11px]" : "px-2.5 py-1 text-xs"
      } ${TINT_PILL[tint]} ${className}`}
    >
      {dot ? <span className={`h-1.5 w-1.5 shrink-0 rounded-full ${TINT_DOT[tint]}`} aria-hidden="true" /> : null}
      <span className="truncate">{children}</span>
    </span>
  );
}

/** A tag chip, optionally removable (× button with its own label). */
export function TagChip({
  tag,
  onRemove,
  disabled,
  size = "sm",
}: {
  tag: string;
  onRemove?: () => void;
  disabled?: boolean;
  size?: "xs" | "sm";
}) {
  const tint = tagTint(tag);
  return (
    <span
      className={`inline-flex max-w-full items-center gap-0.5 rounded-full font-extrabold ${
        size === "xs" ? "py-0.5 pl-2 text-[11px]" : "py-0.5 pl-2.5 text-xs"
      } ${onRemove ? "pr-0.5" : size === "xs" ? "pr-2" : "pr-2.5"} ${TINT_PILL[tint]}`}
    >
      <span className="truncate">{tag}</span>
      {onRemove ? (
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            onRemove();
          }}
          disabled={disabled}
          aria-label={`Remove tag ${tag}`}
          className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full transition hover:bg-white/70 focus-visible:bg-white/70 focus-visible:outline-none disabled:opacity-50 cursor-pointer"
        >
          <svg viewBox="0 0 20 20" className="h-3 w-3" fill="none" stroke="currentColor" strokeWidth={3} strokeLinecap="round" aria-hidden="true">
            <path d="M6 6l8 8M14 6l-8 8" />
          </svg>
        </button>
      ) : null}
    </span>
  );
}

/** Application status (`parent_app.applications.status`). Unknown statuses fall back to sky. */
export const APPLICATION_STATUS_TINT: Record<string, Tint> = {
  in_progress: "butter",
  in_review: "lav",
  enrolling: "sky",
  enrolled: "mint",
  completed: "peach",
};

/** Program keys used by applications and transactions metadata. */
export const PROGRAM_TINT: Record<string, Tint> = {
  summer_26: "butter",
  school_year_26_27: "lav",
  both: "mint",
  homeschool_drop_in: "sky",
};

export const tintFor = (map: Record<string, Tint>, key: string | null | undefined, fallback: Tint = "sky"): Tint =>
  (key ? map[key] : undefined) ?? fallback;

/** Stripe / payment transaction status. */
export const TRANSACTION_STATUS_TINT: Record<string, Tint> = {
  complete: "mint",
  completed: "mint",
  succeeded: "mint",
  paid: "mint",
  pending: "butter",
  processing: "butter",
  requires_payment_method: "butter",
  failed: "coral",
  canceled: "coral",
  cancelled: "coral",
  expired: "peach",
  refunded: "peach",
  partially_refunded: "peach",
};

/** Whether a payment's confirmation email went out (Pipeline): sent / error / missing (no log found). */
export const EMAIL_SEND_TINT: Record<string, Tint> = {
  sent: "mint",
  success: "mint",
  error: "coral",
  missing: "butter",
};

/** Photo release consent (Photo Permissions). `PENDING` = not submitted yet. */
export const PHOTO_CONSENT_TINT: Record<string, Tint> = {
  FULL: "mint",
  LIMITED: "butter",
  NO: "coral",
  PENDING: "lav",
};

/** Activity participation level (Family Preferences). */
export const PARTICIPATION_LEVEL_TINT: Record<string, Tint> = {
  watch: "sky",
  cook_no_eat: "butter",
  full: "mint",
};

/** School-year payment types (SY Payments page: type pills and the Type filter). */
export const SY_PAYMENT_TYPE_TINT: Record<string, Tint> = {
  supply_fee: "sky",
  school_year_tuition: "lav",
  homeschool_dropin: "butter",
  homeschool: "butter",
};

/** SY 2026–2027 commitment intents (SY Commitments). */
export const COMMITMENT_INTENT_TINT: Record<string, Tint> = {
  yes: "mint",
  maybe: "butter",
  no: "coral",
};

/** Paystub status (Payroll). */
export const PAYMENT_STATUS_TINT: Record<string, Tint> = {
  pending: "butter",
  approved: "sky",
  paid: "mint",
};

/** Testimonial review status (Marketing → Testimonials). */
export const TESTIMONIAL_STATUS_TINT: Record<string, Tint> = {
  pending: "butter",
  approved: "mint",
  featured: "lav",
  declined: "peach",
};

/** Referral program stages (Marketing → Referrals). */
export const REFERRAL_STATUS_TINT: Record<string, Tint> = {
  pending: "peach",
  applied: "butter",
  enrolled: "sky",
  rewarded: "mint",
};

/** Campus tour booking status (Marketing → Campus Tours). */
export const TOUR_STATUS_TINT: Record<string, Tint> = {
  pending: "butter",
  confirmed: "mint",
  cancelled: "coral",
  completed: "sky",
  no_show: "peach",
};
