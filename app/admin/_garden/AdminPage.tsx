"use client";

import type { ReactNode } from "react";
import PortalShell from "@/app/parent/_garden/PortalShell";

/**
 * Garden admin page wrapper. Cancels `<main>`'s padding so the cream reaches the edges,
 * then gives the page Garden tokens, toasts and the sheet portal (PortalShell) and the container.
 * `width="wide"` is for table pages (Leads, Applications).
 */
export function AdminPage({
  children,
  width = "default",
  className = "",
}: {
  children: ReactNode;
  width?: "default" | "wide";
  className?: string;
}) {
  return (
    // `relative` keeps absolutely placed (sr-only) text inside `<main>`'s scroll. Without it, the window itself scrolls.
    <div className="relative -mx-4 flex flex-1 flex-col sm:-mx-6 lg:-mx-8">
      <PortalShell className="flex-1">
        <div
          className={`mx-auto flex w-full flex-col px-4 pb-20 pt-6 sm:px-6 sm:pt-10 ${
            width === "wide" ? "max-w-[1400px] gap-6" : "max-w-6xl gap-12"
          } ${className}`}
        >
          {children}
        </div>
      </PortalShell>
    </div>
  );
}

/** Page title block: h1, a count/subtitle line, an optional hand note and the page actions. */
export function AdminPageHeader({
  title,
  subtitle,
  note,
  actions,
}: {
  title: ReactNode;
  subtitle?: ReactNode;
  note?: ReactNode;
  actions?: ReactNode;
}) {
  return (
    <header className="flex flex-wrap items-end justify-between gap-x-6 gap-y-4">
      <div className="min-w-0">
        <h1 className="sf-display text-[2.6rem] leading-[0.95] sm:text-5xl">{title}</h1>
        {subtitle ? <p className="mt-2 text-base font-semibold text-[var(--sf-soft)]">{subtitle}</p> : null}
        {note ? <p className="sf-hand mt-1 text-lg leading-tight text-[var(--sf-sage-deep)]">{note}</p> : null}
      </div>
      {actions ? <div className="flex flex-wrap items-center gap-2.5">{actions}</div> : null}
    </header>
  );
}
