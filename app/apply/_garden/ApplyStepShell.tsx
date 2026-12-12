"use client";

import Image from "next/image";
import Link from "next/link";
import { motion, useReducedMotion } from "framer-motion";
import type { ReactNode } from "react";
import GardenIsland from "@/app/_garden/GardenIsland";
import { StepProgress } from "@/app/parent/_garden/ui";

export type ApplyTint = "mint" | "sky" | "peach" | "lav" | "butter";

const WASH: Record<ApplyTint, string> = {
  mint: "bg-[var(--sf-mint)]/60",
  sky: "bg-[var(--sf-sky)]/60",
  peach: "bg-[var(--sf-peach)]/60",
  lav: "bg-[var(--sf-lav)]/60",
  butter: "bg-[var(--sf-butter)]/45",
};

const TAPE: Record<ApplyTint, string> = {
  mint: "bg-[var(--sf-butter)]/90",
  sky: "bg-[var(--sf-peach)]/90",
  peach: "bg-[var(--sf-sky)]/90",
  lav: "bg-[var(--sf-mint)]/90",
  butter: "bg-[var(--sf-lav)]/90",
};

/** Short names under the progress bar for the five-step application. */
export const APPLY_STEP_LABELS = ["Child", "Guardians", "Health", "Learning", "Sign"];

/**
 * The Garden split layout shared by the application steps and the sign-in page:
 * a pastel panel with a taped polaroid on the left (a photo strip on phones),
 * and the form on warm cream on the right.
 */
export default function ApplyStepShell({
  step,
  total,
  stepLabels,
  tint = "mint",
  photo,
  panelTitle,
  panelNote,
  backHref,
  backLabel = "Back",
  onBack,
  title,
  subtitle,
  wide,
  children,
}: {
  step?: number;
  total?: number;
  stepLabels?: string[];
  tint?: ApplyTint;
  photo: { src: string; alt: string };
  panelTitle: string;
  panelNote: string;
  backHref?: string;
  backLabel?: string;
  /** In-page back (sign-in modes) instead of a link. */
  onBack?: () => void;
  /** The page h1. Leave out when the children render their own h1 (sign-in modes). */
  title?: ReactNode;
  subtitle?: ReactNode;
  wide?: boolean;
  children: ReactNode;
}) {
  const reduce = useReducedMotion();
  const hasSteps = step !== undefined && total !== undefined;
  const backCls =
    "inline-flex min-h-11 items-center gap-1.5 rounded-full px-2 -ml-2 text-sm font-extrabold text-[var(--sf-soft)] transition hover:text-[var(--sf-ink)] focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-[var(--sf-sky)]";

  return (
    <GardenIsland className="min-h-screen bg-[var(--sf-cream)] text-[var(--sf-ink)] lg:flex">
      {/* ── Photo panel (desktop) ── */}
      <aside
        className={`relative hidden overflow-hidden lg:sticky lg:top-0 lg:flex lg:h-screen lg:w-[44%] lg:shrink-0 lg:flex-col lg:justify-between lg:p-10 xl:p-14 ${WASH[tint]}`}
      >
        <Link href="/" className="relative z-10 self-start rounded-full focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-[var(--sf-sky)]">
          <Image src="/assets/Logo.png" alt="Sage Field home" width={84} height={34} className="object-contain" />
        </Link>

        <motion.div
          className="relative mx-auto w-full max-w-[340px]"
          initial={reduce ? false : { opacity: 0, y: 16, rotate: -6 }}
          animate={{ opacity: 1, y: 0, rotate: -3 }}
          transition={{ type: "spring", stiffness: 120, damping: 14 }}
        >
          <div className="sf-polaroid relative transition-transform duration-300 hover:rotate-3">
            <span
              aria-hidden="true"
              className={`absolute -top-3 left-1/2 z-10 h-6 w-24 -translate-x-1/2 -rotate-3 rounded-[3px] shadow-sm ${TAPE[tint]}`}
            />
            <div className="relative aspect-[4/5] overflow-hidden rounded-[3px]">
              <Image src={photo.src} alt={photo.alt} fill sizes="(min-width: 1024px) 340px, 0px" className="object-cover" preload />
            </div>
          </div>
        </motion.div>

        <div className="relative z-10">
          {hasSteps ? (
            <p className="sf-hand text-2xl text-[var(--sf-sage-deep)]" aria-hidden="true">
              step {step} of {total} ✏️
            </p>
          ) : null}
          <p className="sf-display mt-1 text-4xl leading-[1.05] xl:text-5xl">{panelTitle}</p>
          <p className="mt-3 max-w-sm text-base font-semibold leading-relaxed text-[var(--sf-soft)]">{panelNote}</p>
        </div>
      </aside>

      {/* ── Form side ── */}
      <div className="min-w-0 flex-1 lg:flex lg:flex-col">
        {/* Phone header: logo + a small photo strip */}
        <div className={`relative overflow-hidden px-6 pb-6 pt-5 lg:hidden ${WASH[tint]}`}>
          <div className="flex items-center justify-between gap-4">
            <Link href="/" className="rounded-full focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-[var(--sf-sky)]">
              <Image src="/assets/Logo.png" alt="Sage Field home" width={64} height={26} className="object-contain" />
            </Link>
            {hasSteps ? (
              <span className="sf-hand text-xl text-[var(--sf-sage-deep)]" aria-hidden="true">
                step {step} of {total}
              </span>
            ) : null}
          </div>
          <div className="mt-4 flex items-center gap-4">
            <div className="sf-polaroid relative w-24 shrink-0 -rotate-3 !p-1.5 !pb-2.5">
              <div className="relative aspect-square overflow-hidden rounded-[3px]">
                <Image src={photo.src} alt="" fill sizes="96px" className="object-cover" />
              </div>
            </div>
            <div className="min-w-0">
              <p className="sf-display text-2xl leading-tight">{panelTitle}</p>
              <p className="mt-1 text-sm font-semibold leading-snug text-[var(--sf-soft)]">{panelNote}</p>
            </div>
          </div>
        </div>

        <main className="px-6 pb-24 pt-6 sm:px-10 lg:flex lg:flex-1 lg:flex-col lg:justify-center lg:px-14 lg:py-16">
          <div className={`mx-auto w-full ${wide ? "max-w-xl" : "max-w-lg"}`}>
            <div className="flex min-h-11 items-center justify-between gap-4">
              {onBack ? (
                <button type="button" onClick={onBack} className={backCls}>
                  <span aria-hidden="true">←</span> {backLabel}
                </button>
              ) : backHref ? (
                <Link href={backHref} className={backCls}>
                  <span aria-hidden="true">←</span> {backLabel}
                </Link>
              ) : (
                <span />
              )}
              {hasSteps ? (
                <span className="text-xs font-extrabold text-[var(--sf-soft)]">
                  Step {step} of {total}
                </span>
              ) : null}
            </div>

            {hasSteps ? (
              <div className="mt-3">
                <StepProgress current={step} total={total} labels={stepLabels} />
              </div>
            ) : null}

            <motion.div
              initial={reduce ? false : { opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.4, ease: "easeOut" }}
            >
              {title ? <h1 className="sf-display mt-8 text-4xl leading-[1.05] sm:text-5xl">{title}</h1> : null}
              {subtitle ? <p className="mt-3 text-base font-semibold leading-relaxed text-[var(--sf-soft)]">{subtitle}</p> : null}
              <div className={title ? "mt-8" : "mt-6"}>{children}</div>
            </motion.div>
          </div>
        </main>
      </div>
    </GardenIsland>
  );
}
