"use client";

import type { MouseEvent, ReactNode } from "react";
import * as DropdownMenu from "@radix-ui/react-dropdown-menu";
import { Columns3 } from "lucide-react";
import { CheckIcon, btnGhostSm } from "@/app/parent/_garden/ui";
import { useSheetPortal } from "@/app/parent/_garden/sheet";

export type DataColumn<T> = {
  key: string;
  label: string;
  render: (row: T) => ReactNode;
  /** CSS width for the column (e.g. "9rem", "18%"). Unset columns share the rest. */
  width?: string;
  className?: string;
  /** Keep the header for screen readers but hide it visually (e.g. an "Actions" column of icon buttons). */
  hideLabel?: boolean;
  /** Right-align the header and cells, e.g. for amounts. */
  align?: "right";
};

type Selection = {
  selected: Set<string>;
  onToggle: (id: string) => void;
  onToggleAll: (ids: string[], select: boolean) => void;
  /** Accessible label for a row checkbox, e.g. "Select Ava R.". */
  label: (id: string) => string;
  /** Rows that can't be selected get a disabled checkbox; select-all skips them. */
  isSelectable?: (id: string) => boolean;
  /** Tooltip / hint for a disabled checkbox, e.g. "No parent email". */
  disabledReason?: (id: string) => string | undefined;
};

/** Mark a control inside a row so clicking it doesn't open the row: `<div data-row-stop>…</div>`. */
const ROW_STOP = "[data-row-stop]";

/**
 * Garden admin table. The header sticks to the top of `<main>`; under a pinned bar, set `--table-top` on a parent
 * to the bar's height. At ≥md: a white card with a sticky header and hover rows (click a row, or its first-cell
 * button for keyboard users, to open it). Below md: `renderCard` per row as a tappable card list; a control
 * inside a card wrapped in `data-row-stop` stays clickable and doesn't open the row.
 */
export function DataTable<T>({
  caption,
  columns,
  rows,
  rowKey,
  rowLabel,
  onRowClick,
  hiddenColumns,
  renderCard,
  selection,
  activeKey,
  cardsBelow = "md",
  rowTone,
}: {
  /** Screen-reader caption, e.g. "Leads". */
  caption: string;
  columns: DataColumn<T>[];
  rows: T[];
  rowKey: (row: T) => string;
  /** Accessible name for opening a row, e.g. "Open Jane Doe". */
  rowLabel: (row: T) => string;
  onRowClick?: (row: T) => void;
  hiddenColumns?: Set<string>;
  renderCard: (row: T) => ReactNode;
  selection?: Selection;
  /** Highlights the row whose sheet is open. */
  activeKey?: string | null;
  /** Below this width rows render as cards. Use "lg" for tables with many columns. */
  cardsBelow?: "md" | "lg";
  /** Optional background class for a row and its card (e.g. a tinted sub-row), used when it isn't active or selected. */
  rowTone?: (row: T) => string | undefined;
}) {
  const visible = columns.filter((c) => !hiddenColumns?.has(c.key));
  const ids = rows.map(rowKey).filter((id) => !selection?.isSelectable || selection.isSelectable(id));
  const allSelected = !!selection && ids.length > 0 && ids.every((id) => selection.selected.has(id));
  const someSelected = !!selection && ids.some((id) => selection.selected.has(id));

  const onRow = (e: MouseEvent, row: T) => {
    if ((e.target as HTMLElement).closest(ROW_STOP)) return;
    onRowClick?.(row);
  };

  return (
    <>
      {/* Desktop table */}
      <div
        className={`hidden overflow-clip rounded-[28px] bg-white shadow-[0_20px_50px_-30px_rgba(43,42,38,0.5)] ring-1 ring-[var(--sf-ink)]/[0.06] ${
          cardsBelow === "lg" ? "lg:block" : "md:block"
        }`}
      >
        <table className="w-full table-fixed border-separate border-spacing-0 text-left">
          <caption className="sr-only">{caption}</caption>
          <colgroup>
            {selection ? <col style={{ width: "3.25rem" }} /> : null}
            {visible.map((c) => (
              <col key={c.key} style={c.width ? { width: c.width } : undefined} />
            ))}
          </colgroup>
          <thead>
            <tr>
              {selection ? (
                <th scope="col" className="sticky top-[var(--table-top,0px)] z-[1] border-b border-[var(--sf-ink)]/10 bg-[var(--sf-cream)] px-3 py-3">
                  <input
                    type="checkbox"
                    aria-label={allSelected ? "Deselect all rows" : "Select all rows"}
                    checked={allSelected}
                    ref={(el) => {
                      if (el) el.indeterminate = someSelected && !allSelected;
                    }}
                    onChange={() => selection.onToggleAll(ids, !allSelected)}
                    disabled={ids.length === 0}
                    className="h-4 w-4 cursor-pointer accent-[var(--sf-sage)] disabled:cursor-not-allowed disabled:opacity-40"
                  />
                </th>
              ) : null}
              {visible.map((c) => (
                <th
                  key={c.key}
                  scope="col"
                  className={`sticky top-[var(--table-top,0px)] z-[1] border-b border-[var(--sf-ink)]/10 bg-[var(--sf-cream)] px-3 py-3 text-xs font-extrabold text-[var(--sf-soft)] ${
                    c.align === "right" ? "text-right" : ""
                  }`}
                >
                  {c.hideLabel ? <span className="sr-only">{c.label}</span> : c.label}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {rows.map((row, ri) => {
              const id = rowKey(row);
              const isActive = activeKey === id;
              const isSelected = selection?.selected.has(id);
              const canSelect = !selection?.isSelectable || selection.isSelectable(id);
              return (
                <tr
                  key={id}
                  onClick={(e) => onRow(e, row)}
                  className={`group align-middle transition-colors ${onRowClick ? "cursor-pointer" : ""} ${
                    isActive ? "bg-[var(--sf-mint)]/40" : isSelected ? "bg-[var(--sf-butter)]/30" : `${rowTone?.(row) ?? ""} hover:bg-[var(--sf-cream)]`
                  }`}
                >
                  {selection ? (
                    <td className={`px-3 py-2.5 ${ri > 0 ? "border-t border-[var(--sf-ink)]/[0.06]" : ""}`} data-row-stop>
                      <input
                        type="checkbox"
                        aria-label={selection.label(id)}
                        checked={!!isSelected}
                        onChange={() => selection.onToggle(id)}
                        disabled={!canSelect}
                        title={canSelect ? undefined : selection.disabledReason?.(id)}
                        className="h-4 w-4 cursor-pointer accent-[var(--sf-sage)] disabled:cursor-not-allowed disabled:opacity-40"
                      />
                    </td>
                  ) : null}
                  {visible.map((c, ci) => (
                    <td
                      key={c.key}
                      className={`min-w-0 px-3 py-2.5 text-sm ${ri > 0 ? "border-t border-[var(--sf-ink)]/[0.06]" : ""} ${
                        c.align === "right" ? "text-right" : ""
                      } ${c.className ?? ""}`}
                    >
                      {ci === 0 && onRowClick ? (
                        <div className="flex min-w-0 items-center">
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              onRowClick(row);
                            }}
                            className="sr-only focus:not-sr-only focus:mr-2 focus:rounded-full focus:bg-[var(--sf-sky)] focus:px-2 focus:py-1 focus:text-xs focus:font-extrabold"
                          >
                            {rowLabel(row)}
                          </button>
                          <div className="min-w-0 flex-1">{c.render(row)}</div>
                        </div>
                      ) : (
                        c.render(row)
                      )}
                    </td>
                  ))}
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      {/* Phone cards */}
      <ul className={`flex flex-col gap-2.5 ${cardsBelow === "lg" ? "lg:hidden" : "md:hidden"}`} aria-label={caption}>
        {rows.map((row) => {
          const id = rowKey(row);
          const isSelected = selection?.selected.has(id);
          const canSelect = !selection?.isSelectable || selection.isSelectable(id);
          return (
            <li
              key={id}
              className={`relative min-w-0 rounded-[22px] p-4 shadow-[0_3px_0_0_rgba(43,42,38,0.06)] ring-1 ring-[var(--sf-ink)]/[0.06] transition active:translate-y-0.5 ${
                activeKey === id ? "bg-[var(--sf-mint)]/50" : isSelected ? "bg-[var(--sf-butter)]/40" : (rowTone?.(row) ?? "bg-white")
              }`}
            >
              {onRowClick ? (
                <button
                  type="button"
                  onClick={() => onRowClick(row)}
                  aria-label={rowLabel(row)}
                  className="absolute inset-0 rounded-[22px] focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-[var(--sf-sky)] cursor-pointer"
                />
              ) : null}
              <div className={`pointer-events-none relative min-w-0 [&_[data-row-stop]]:pointer-events-auto ${selection ? "pr-10" : ""}`}>{renderCard(row)}</div>
              {selection ? (
                <label
                  className="absolute right-2 top-2 z-[1] flex h-11 w-11 cursor-pointer items-center justify-center rounded-full"
                  title={canSelect ? undefined : selection.disabledReason?.(id)}
                >
                  <input
                    type="checkbox"
                    aria-label={selection.label(id)}
                    checked={!!isSelected}
                    onChange={() => selection.onToggle(id)}
                    disabled={!canSelect}
                    className="h-5 w-5 cursor-pointer accent-[var(--sf-sage)] disabled:cursor-not-allowed disabled:opacity-40"
                  />
                </label>
              ) : null}
            </li>
          );
        })}
      </ul>
    </>
  );
}

/** "Columns" picker for a DataTable (desktop only). */
export function ColumnsMenu({
  columns,
  hidden,
  onToggle,
}: {
  columns: { key: string; label: string }[];
  hidden: Set<string>;
  onToggle: (key: string) => void;
}) {
  const container = useSheetPortal();
  return (
    <DropdownMenu.Root modal={false}>
      <DropdownMenu.Trigger asChild>
        <button type="button" className={`${btnGhostSm} max-md:!hidden`}>
          <Columns3 className="h-4 w-4" aria-hidden="true" />
          Columns
        </button>
      </DropdownMenu.Trigger>
      <DropdownMenu.Portal container={container ?? undefined}>
        <DropdownMenu.Content
          align="end"
          sideOffset={6}
          className="z-[80] min-w-[200px] rounded-[20px] bg-white p-1.5 shadow-[0_20px_50px_-20px_rgba(43,42,38,0.45)] ring-1 ring-[var(--sf-ink)]/10"
        >
          {columns.map((c) => {
            const shown = !hidden.has(c.key);
            return (
              <DropdownMenu.CheckboxItem
                key={c.key}
                checked={shown}
                onCheckedChange={() => onToggle(c.key)}
                onSelect={(e) => e.preventDefault()}
                className="flex min-h-10 cursor-pointer items-center gap-2.5 rounded-[14px] px-3 text-sm font-bold text-[var(--sf-ink)] outline-none data-[highlighted]:bg-[var(--sf-mint)]/60"
              >
                <span
                  className={`flex h-5 w-5 shrink-0 items-center justify-center rounded-[6px] ${
                    shown ? "bg-[var(--sf-sage)] text-white" : "ring-2 ring-[var(--sf-ink)]/25"
                  }`}
                  aria-hidden="true"
                >
                  {shown ? <CheckIcon className="h-3 w-3" /> : null}
                </span>
                {c.label}
              </DropdownMenu.CheckboxItem>
            );
          })}
        </DropdownMenu.Content>
      </DropdownMenu.Portal>
    </DropdownMenu.Root>
  );
}
