"use client";

import { useState, type ReactNode } from "react";
import { ArrowLeft } from "lucide-react";
import { Segmented } from "@/app/parent/_garden/tabs";
import { btnGhostSm } from "@/app/parent/_garden/ui";

/** A white column card with a small header row and its own scroll area at ≥lg. */
export function MasterColumn({
  title,
  children,
  className = "",
  bodyClassName = "",
  labelledBy,
}: {
  title: ReactNode;
  children: ReactNode;
  className?: string;
  bodyClassName?: string;
  /** id for the header, so the column can be a labelled region. */
  labelledBy: string;
}) {
  return (
    <section
      aria-labelledby={labelledBy}
      className={`flex min-h-0 min-w-0 flex-col overflow-hidden rounded-[28px] bg-white shadow-[0_20px_50px_-30px_rgba(43,42,38,0.5)] ring-1 ring-[var(--sf-ink)]/[0.06] ${className}`}
    >
      <h2
        id={labelledBy}
        className="shrink-0 border-b border-[var(--sf-ink)]/[0.06] bg-[var(--sf-cream)] px-5 py-3 text-xs font-extrabold uppercase tracking-wide text-[var(--sf-soft)]"
      >
        {title}
      </h2>
      <div className={`min-h-0 lg:flex-1 lg:overflow-y-auto ${bodyClassName}`}>{children}</div>
    </section>
  );
}

/**
 * List → detail (→ aside) layout.
 * ≥lg: columns side by side, each scrolling on its own, filling the viewport height.
 * Below lg: the list alone; once something is selected, the detail replaces it with a back
 * button, and the aside (if any) sits behind a "main / aside" Segmented switch.
 */
export function MasterDetail({
  list,
  detail,
  aside,
  selected,
  onBack,
  backLabel,
  mainLabel,
  asideLabel,
  columns = "lg:grid-cols-[280px_minmax(0,1fr)_320px]",
  columnsNoAside = "lg:grid-cols-[280px_minmax(0,1fr)]",
}: {
  list: ReactNode;
  detail: ReactNode;
  aside?: ReactNode;
  /** Whether a list item is selected (phones then show the detail). */
  selected: boolean;
  onBack: () => void;
  backLabel: string;
  mainLabel?: string;
  asideLabel?: string;
  columns?: string;
  columnsNoAside?: string;
}) {
  const [tab, setTab] = useState<"main" | "aside">("main");
  const hasAside = !!aside;

  return (
    <div
      className={`grid grid-cols-1 gap-4 lg:h-[calc(100dvh-13rem)] lg:min-h-[520px] ${hasAside ? columns : columnsNoAside}`}
    >
      <div className={`min-h-0 min-w-0 lg:flex lg:flex-col ${selected ? "hidden lg:flex" : ""}`}>{list}</div>

      <div className={`min-h-0 min-w-0 flex-col gap-3 lg:flex ${selected ? "flex" : "hidden lg:flex"}`}>
        <div className="flex flex-col gap-3 lg:hidden">
          <button
            type="button"
            onClick={() => {
              setTab("main");
              onBack();
            }}
            className={`${btnGhostSm} self-start`}
          >
            <ArrowLeft className="h-4 w-4" aria-hidden="true" />
            {backLabel}
          </button>
          {hasAside && mainLabel && asideLabel ? (
            <Segmented
              label="View"
              fullWidth
              value={tab}
              onChange={setTab}
              options={[
                { value: "main", label: mainLabel },
                { value: "aside", label: asideLabel },
              ]}
            />
          ) : null}
        </div>
        <div className={`min-h-0 min-w-0 lg:flex lg:flex-1 lg:flex-col ${hasAside && tab === "aside" ? "hidden" : ""}`}>
          {detail}
        </div>
      </div>

      {/* Rendered once: third column at ≥lg, under the switch on phones. */}
      {hasAside ? (
        <div className={`min-h-0 min-w-0 flex-col lg:flex ${selected && tab === "aside" ? "flex" : "hidden"}`}>{aside}</div>
      ) : null}
    </div>
  );
}
