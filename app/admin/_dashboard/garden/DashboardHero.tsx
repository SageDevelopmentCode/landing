"use client";

import { RefreshCw } from "lucide-react";
import { useNow } from "@/app/parent/_garden/time";
import { getGreeting } from "@/app/parent/_garden/format";
import { Spinner, btnGhostSm } from "@/app/parent/_garden/ui";

export default function DashboardHero({
  needsCount,
  refreshing,
  onRefresh,
  onJumpToNeeds,
}: {
  needsCount: number;
  refreshing: boolean;
  onRefresh: () => void;
  onJumpToNeeds: () => void;
}) {
  const now = useNow();

  return (
    <section className="flex flex-wrap items-end justify-between gap-x-6 gap-y-5" aria-labelledby="admin-dashboard-title">
      <div className="min-w-0">
        <p className="sf-hand min-h-[2rem] text-2xl text-[var(--sf-sage-deep)]" aria-live="off">
          {now ? `${getGreeting(now)},` : " "}
        </p>
        <h1 id="admin-dashboard-title" className="sf-display text-[3rem] leading-[0.95] sm:text-6xl">
          Dashboard
        </h1>
        <p className="mt-3 text-lg leading-relaxed text-[var(--sf-soft)]">Welcome to your Sage Field School admin portal</p>

        <div className="mt-5 flex flex-wrap items-center gap-2.5">
          <span className="inline-flex min-h-10 items-center gap-1.5 rounded-full bg-[var(--sf-mint)] px-4 py-1.5 text-sm font-extrabold text-[var(--sf-sage-deep)]">
            <span aria-hidden="true">📅</span>
            {now ? now.toLocaleDateString("en-US", { weekday: "long", month: "long", day: "numeric" }) : "Today"}
          </span>
          <button
            type="button"
            onClick={onJumpToNeeds}
            className={`inline-flex min-h-10 items-center gap-2 rounded-full px-4 py-1.5 text-sm font-extrabold transition hover:-translate-y-0.5 focus-visible:-translate-y-0.5 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-[var(--sf-sky)] cursor-pointer ${
              needsCount > 0 ? "bg-[var(--sf-coral)]/25 text-[var(--sf-coral-deep)]" : "bg-[var(--sf-mint)] text-[var(--sf-sage-deep)]"
            }`}
          >
            {needsCount > 0 ? (
              <>
                <span className="relative flex h-2.5 w-2.5" aria-hidden="true">
                  <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-[var(--sf-coral-deep)] opacity-60 motion-reduce:hidden" />
                  <span className="relative inline-flex h-2.5 w-2.5 rounded-full bg-[var(--sf-coral-deep)]" />
                </span>
                {needsCount} thing{needsCount > 1 ? "s" : ""} need{needsCount > 1 ? "" : "s"} you
              </>
            ) : (
              <>
                <span aria-hidden="true">🌿</span> All caught up
              </>
            )}
          </button>
        </div>
      </div>

      <button type="button" onClick={onRefresh} disabled={refreshing} className={btnGhostSm}>
        {refreshing ? <Spinner /> : <RefreshCw className="h-4 w-4" aria-hidden="true" />}
        {refreshing ? "Refreshing…" : "Refresh"}
      </button>
    </section>
  );
}
