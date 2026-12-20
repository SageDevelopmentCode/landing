"use client";

import type { ReactNode } from "react";
import { ChevronLeft } from "lucide-react";
import { TINT_DOT, type Tint } from "./status";

export type BoardColumn<T> = {
  key: string;
  label: string;
  tint: Tint;
  items: T[];
  /** Shows a collapse button; collapsed columns become a slim vertical tab. */
  collapsible?: boolean;
};

/**
 * Kanban board. Columns scroll sideways inside their own region (never the page).
 * Desktop: 18rem columns. Phones: a snap rail of ~85%-wide columns.
 *
 * Cards are clickable (`onOpen`); controls inside a card that should not open it go in a
 * `data-row-stop` element, like DataTable rows.
 */
export function Board<T>({
  label,
  columns,
  collapsed,
  onToggleCollapse,
  itemKey,
  itemLabel,
  onOpen,
  renderCard,
  emptyLabel,
  isActive,
  loading = false,
}: {
  /** Accessible name of the scroll region, e.g. "Applications board". */
  label: string;
  columns: BoardColumn<T>[];
  collapsed?: Set<string>;
  onToggleCollapse?: (key: string) => void;
  itemKey: (item: T) => string;
  /** Accessible name for opening a card, e.g. "Open Ava R.". */
  itemLabel: (item: T) => string;
  onOpen?: (item: T) => void;
  renderCard: (item: T) => ReactNode;
  /** Shown in an empty column, e.g. "No applications". */
  emptyLabel: string;
  /** Highlights the card whose sheet is open. */
  isActive?: (item: T) => boolean;
  /** Counts show "—" while the column contents are still being worked out. */
  loading?: boolean;
}) {
  return (
    <div
      role="region"
      aria-label={label}
      tabIndex={0}
      className="-mx-4 min-w-0 snap-x snap-mandatory overflow-x-auto px-4 pb-4 [scroll-padding-inline:1rem] focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-[var(--sf-sky)] sm:mx-0 sm:snap-none sm:rounded-[28px] sm:px-0"
    >
      <div className="flex w-max items-start gap-3 sm:gap-4">
        {columns.map((col) => {
          const isCollapsed = !!col.collapsible && !!collapsed?.has(col.key);
          if (isCollapsed) {
            return (
              <button
                key={col.key}
                type="button"
                onClick={() => onToggleCollapse?.(col.key)}
                aria-expanded={false}
                title={`${col.label} (${col.items.length}) — click to expand`}
                className="flex min-h-[220px] w-11 shrink-0 snap-start flex-col items-center gap-2 rounded-[22px] bg-white py-3 ring-1 ring-[var(--sf-ink)]/[0.08] transition hover:bg-[var(--sf-butter)]/40 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-[var(--sf-sky)] cursor-pointer"
              >
                <span className={`h-2.5 w-2.5 rounded-full ${TINT_DOT[col.tint]}`} aria-hidden="true" />
                <span className="select-none text-xs font-extrabold text-[var(--sf-soft)] [writing-mode:vertical-rl] rotate-180">
                  {col.label}
                </span>
                <span className="mt-auto text-xs font-extrabold tabular-nums text-[var(--sf-ink)]">{loading ? "—" : col.items.length}</span>
                <span className="sr-only">Expand column</span>
              </button>
            );
          }
          return (
            <section
              key={col.key}
              aria-label={loading ? col.label : `${col.label}, ${col.items.length}`}
              aria-busy={loading || undefined}
              className="flex w-[85vw] max-w-[20rem] shrink-0 snap-start flex-col gap-2.5 rounded-[26px] bg-[var(--sf-ink)]/[0.035] p-2.5 sm:w-72"
            >
              <header className="flex min-h-10 items-center justify-between gap-2 px-2">
                <h3 className="flex min-w-0 items-center gap-2 text-sm font-extrabold">
                  <span className={`h-2.5 w-2.5 shrink-0 rounded-full ${TINT_DOT[col.tint]}`} aria-hidden="true" />
                  <span className="truncate">{col.label}</span>
                </h3>
                <div className="flex shrink-0 items-center gap-1">
                  <span className="rounded-full bg-white px-2 py-0.5 text-xs font-extrabold tabular-nums text-[var(--sf-soft)]">
                    {loading ? "—" : col.items.length}
                  </span>
                  {col.collapsible && onToggleCollapse ? (
                    <button
                      type="button"
                      onClick={() => onToggleCollapse(col.key)}
                      aria-expanded={true}
                      title="Collapse column"
                      className="flex h-9 w-9 items-center justify-center rounded-full text-[var(--sf-soft)] transition hover:bg-white hover:text-[var(--sf-ink)] focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-[var(--sf-sky)] cursor-pointer"
                    >
                      <ChevronLeft className="h-4 w-4" aria-hidden="true" />
                      <span className="sr-only">Collapse {col.label}</span>
                    </button>
                  ) : null}
                </div>
              </header>
              {col.items.length === 0 ? (
                <p className="px-2 pb-2 text-xs font-semibold italic text-[var(--sf-soft)]">{emptyLabel}</p>
              ) : (
                <ul className="flex flex-col gap-2.5">
                  {col.items.map((item) => (
                    <li
                      key={itemKey(item)}
                      className={`relative min-w-0 rounded-[20px] p-4 shadow-[0_3px_0_0_rgba(43,42,38,0.06)] ring-1 ring-[var(--sf-ink)]/[0.06] transition hover:-translate-y-0.5 ${
                        isActive?.(item) ? "bg-[var(--sf-mint)]/60" : "bg-white"
                      }`}
                    >
                      {onOpen ? (
                        <button
                          type="button"
                          onClick={() => onOpen(item)}
                          aria-label={itemLabel(item)}
                          className="absolute inset-0 rounded-[20px] focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-[var(--sf-sky)] cursor-pointer"
                        />
                      ) : null}
                      <div className="pointer-events-none relative min-w-0 [&_[data-row-stop]]:pointer-events-auto">
                        {renderCard(item)}
                      </div>
                    </li>
                  ))}
                </ul>
              )}
            </section>
          );
        })}
      </div>
    </div>
  );
}
