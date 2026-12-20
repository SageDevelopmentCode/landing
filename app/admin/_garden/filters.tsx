"use client";

import { useState, type ReactNode } from "react";
import { Search, SlidersHorizontal, X } from "lucide-react";
import { btnGhostSm, btnSheetPrimary } from "@/app/parent/_garden/ui";
import AdminSheet from "./AdminSheet";
import { TINT_DOT, TINT_PILL, type Tint } from "./status";

/** Pill search input with an icon and a clear button. */
export function SearchField({
  value,
  onChange,
  placeholder = "Search…",
  label,
  className = "",
}: {
  value: string;
  onChange: (v: string) => void;
  placeholder?: string;
  /** Accessible name, e.g. "Search leads". */
  label: string;
  className?: string;
}) {
  return (
    <div
      className={`flex min-h-11 items-center gap-2 rounded-full bg-white pl-4 pr-1 ring-2 ring-[var(--sf-ink)]/10 transition focus-within:ring-[var(--sf-sage)] ${className}`}
    >
      <Search className="h-4 w-4 shrink-0 text-[var(--sf-soft)]" aria-hidden="true" />
      <input
        type="search"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder}
        aria-label={label}
        className="min-w-0 flex-1 bg-transparent py-2 text-[15px] font-semibold text-[var(--sf-ink)] outline-none placeholder:font-semibold placeholder:text-[var(--sf-soft)]/60 [&::-webkit-search-cancel-button]:hidden"
      />
      {value ? (
        <button
          type="button"
          onClick={() => onChange("")}
          aria-label="Clear search"
          className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-[var(--sf-soft)] transition hover:bg-[var(--sf-ink)]/[0.06] focus-visible:bg-[var(--sf-ink)]/[0.06] focus-visible:outline-none cursor-pointer"
        >
          <X className="h-4 w-4" aria-hidden="true" />
        </button>
      ) : null}
    </div>
  );
}

export type ChipOption<V extends string> = { value: V; label: ReactNode; count?: number; tint?: Tint };

/** Toggle pills with counts (`aria-pressed`). The caller decides single vs multi select. */
export function FilterChips<V extends string>({
  label,
  options,
  isActive,
  onToggle,
  variant = "include",
  onClear,
  clearLabel = "Clear",
}: {
  /** Group name, shown above the chips and used as the group's accessible name. */
  label?: string;
  options: ChipOption<V>[];
  isActive: (v: V) => boolean;
  onToggle: (v: V) => void;
  /** `exclude`: an active chip hides matching rows, shown coral with ✕ and a strikethrough. */
  variant?: "include" | "exclude";
  /** Optional per-group clear link, shown while any chip in the group is on. */
  onClear?: () => void;
  clearLabel?: string;
}) {
  const anyActive = options.some((o) => isActive(o.value));
  return (
    <div role="group" aria-label={label} className="min-w-0">
      {label ? <p className="mb-2 text-xs font-extrabold text-[var(--sf-soft)]">{label}</p> : null}
      <div className="flex flex-wrap items-center gap-2">
        {options.map((o) => {
          const active = isActive(o.value);
          return (
            <button
              key={o.value}
              type="button"
              aria-pressed={active}
              onClick={() => onToggle(o.value)}
              className={`inline-flex min-h-10 items-center gap-1.5 rounded-full px-3.5 text-[13px] font-extrabold transition focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-[var(--sf-sky)] cursor-pointer ${
                active && variant === "exclude"
                  ? `${TINT_PILL.coral} ring-2 ring-current/30`
                  : active
                  ? o.tint
                    ? `${TINT_PILL[o.tint]} ring-2 ring-current/30`
                    : "bg-[var(--sf-ink)] text-white"
                  : "bg-white text-[var(--sf-soft)] ring-1 ring-[var(--sf-ink)]/10 hover:text-[var(--sf-ink)] hover:ring-[var(--sf-ink)]/25"
              }`}
            >
              {o.tint && !active ? <span className={`h-2 w-2 shrink-0 rounded-full ${TINT_DOT[o.tint]}`} aria-hidden="true" /> : null}
              {active && variant === "exclude" ? <span aria-hidden="true">✕</span> : active && o.tint ? <span aria-hidden="true">✓</span> : null}
              {active && variant === "exclude" ? (
                <>
                  <span className="line-through decoration-2">{o.label}</span>
                  <span className="sr-only"> (hidden)</span>
                </>
              ) : (
                o.label
              )}
              {o.count !== undefined ? (
                <span
                  className={`min-w-5 rounded-full px-1.5 text-center text-[11px] tabular-nums ${
                    active ? "bg-white/50" : "bg-[var(--sf-ink)]/[0.06]"
                  }`}
                >
                  {o.count}
                </span>
              ) : null}
            </button>
          );
        })}
        {onClear && anyActive ? (
          <button
            type="button"
            onClick={onClear}
            className="min-h-10 rounded-full px-2 text-[13px] font-extrabold text-[var(--sf-sage-deep)] underline-offset-4 hover:underline focus-visible:underline focus-visible:outline-none cursor-pointer"
          >
            {clearLabel}
            {label ? <span className="sr-only"> {label}</span> : null}
          </button>
        ) : null}
      </div>
    </div>
  );
}

/**
 * Search plus filter groups. Desktop (≥md): everything inline. Phones: the search stays, and the filter
 * groups move into a bottom sheet behind a "Filters · n" button with a "Show n results" footer.
 */
export function FilterBar({
  search,
  children,
  activeCount,
  resultCount,
  resultNoun = "results",
  onClear,
}: {
  search?: ReactNode;
  /** The filter groups (FilterChips…). Rendered once inline at ≥md and once in the phone sheet. */
  children?: ReactNode;
  /** How many filters are on (shown on the phone button). */
  activeCount: number;
  resultCount: number;
  resultNoun?: string;
  onClear?: () => void;
}) {
  const [open, setOpen] = useState(false);
  return (
    <div className="flex flex-col gap-4">
      <div className="flex items-center gap-2.5">
        {search ? <div className="min-w-0 flex-1 md:max-w-sm">{search}</div> : null}
        {children ? (
          <button
            type="button"
            onClick={() => setOpen(true)}
            className={`${btnGhostSm} shrink-0 md:!hidden`}
            aria-haspopup="dialog"
          >
            <SlidersHorizontal className="h-4 w-4" aria-hidden="true" />
            Filters
            {activeCount > 0 ? (
              <span className="flex h-5 min-w-5 items-center justify-center rounded-full bg-[var(--sf-coral-deep)] px-1.5 text-[11px] text-white">
                {activeCount}
                <span className="sr-only"> on</span>
              </span>
            ) : null}
          </button>
        ) : null}
        {onClear && activeCount > 0 ? (
          <button type="button" onClick={onClear} className="hidden min-h-11 rounded-full px-3 text-sm font-extrabold text-[var(--sf-sage-deep)] underline-offset-4 hover:underline focus-visible:underline focus-visible:outline-none md:inline-flex md:items-center cursor-pointer">
            Clear filters
          </button>
        ) : null}
      </div>
      {children ? <div className="hidden flex-col gap-4 md:flex">{children}</div> : null}
      {children ? (
        <AdminSheet
          isOpen={open}
          onClose={() => setOpen(false)}
          title="Filters"
          icon="🔎"
          note={activeCount > 0 ? `${activeCount} on` : undefined}
          footer={
            <div className="flex flex-col gap-2">
              <button type="button" className={btnSheetPrimary} onClick={() => setOpen(false)}>
                Show {resultCount} {resultNoun}
              </button>
              {onClear && activeCount > 0 ? (
                <button type="button" onClick={onClear} className={`${btnGhostSm} w-full`}>
                  Clear filters
                </button>
              ) : null}
            </div>
          }
        >
          <div className="flex flex-col gap-6 pt-1">{children}</div>
        </AdminSheet>
      ) : null}
    </div>
  );
}

/**
 * Stat cards. With `onSelect` they are toggle buttons that filter the list (`aria-pressed`);
 * without it they are read-only figures (`count` may then be text, e.g. an average or "—").
 */
export function StatTiles<V extends string>({
  label,
  tiles,
  active = null,
  onSelect,
  valueSize = "lg",
}: {
  label: string;
  /** `hint` is a small line under the figure, e.g. "missing + errors". */
  tiles: { value: V; label: string; count: number | string; tint: Tint; emoji?: string; hint?: string }[];
  active?: V | null;
  onSelect?: (v: V) => void;
  /** "sm" for long figures such as money ("$117,995.71"), so they fit two-up on phones. */
  valueSize?: "lg" | "sm";
}) {
  return (
    <div role="group" aria-label={label} className="grid grid-cols-2 gap-2.5 sm:grid-cols-[repeat(auto-fit,minmax(150px,1fr))] sm:gap-3">
      {tiles.map((t) => {
        const on = !!onSelect && active === t.value;
        const body = (
          <>
            <span className="flex items-center gap-1.5 text-xs font-extrabold text-current opacity-80">
              {t.emoji ? <span aria-hidden="true">{t.emoji}</span> : <span className={`h-2 w-2 rounded-full ${TINT_DOT[t.tint]}`} aria-hidden="true" />}
              {t.label}
            </span>
            <span className={`sf-display leading-none tabular-nums ${valueSize === "sm" ? "text-[22px] xl:text-3xl" : "text-3xl"}`}>{t.count}</span>
            {t.hint ? <span className="-mt-1 text-[11px] font-bold opacity-60">{t.hint}</span> : null}
          </>
        );
        const base = "flex min-h-[88px] flex-col items-start justify-between rounded-[22px] p-4 text-left";
        const idle = "bg-white shadow-[0_3px_0_0_rgba(43,42,38,0.06)] ring-1 ring-[var(--sf-ink)]/[0.06]";
        if (!onSelect) {
          return (
            <div key={t.value} className={`${base} ${idle}`}>
              {body}
            </div>
          );
        }
        return (
          <button
            key={t.value}
            type="button"
            aria-pressed={on}
            onClick={() => onSelect(t.value)}
            className={`${base} transition hover:-translate-y-0.5 focus-visible:-translate-y-0.5 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-[var(--sf-sky)] cursor-pointer ${
              on ? `${TINT_PILL[t.tint]} ring-2 ring-current/30` : idle
            }`}
          >
            {body}
          </button>
        );
      })}
    </div>
  );
}

/**
 * On/off switch (`role="switch"`) for a view toggle such as "All Transactions".
 * The whole pill is the hit target (≥44px tall); the label stays visible.
 */
export function ToggleSwitch({
  checked,
  onChange,
  label,
  className = "",
}: {
  checked: boolean;
  onChange: (next: boolean) => void;
  label: ReactNode;
  className?: string;
}) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      onClick={() => onChange(!checked)}
      className={`inline-flex min-h-11 items-center gap-2.5 rounded-full bg-white px-4 text-sm font-extrabold ring-2 ring-[var(--sf-ink)]/10 transition hover:ring-[var(--sf-ink)]/25 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-[var(--sf-sky)] cursor-pointer ${
        checked ? "text-[var(--sf-sage-deep)]" : "text-[var(--sf-soft)]"
      } ${className}`}
    >
      <span
        aria-hidden="true"
        className={`relative h-6 w-10 shrink-0 rounded-full transition-colors ${checked ? "bg-[var(--sf-sage)]" : "bg-[var(--sf-ink)]/15"}`}
      >
        <span
          className={`absolute left-0 top-1 h-4 w-4 rounded-full bg-white shadow transition-transform motion-reduce:transition-none ${checked ? "translate-x-5" : "translate-x-1"}`}
        />
      </span>
      {label}
    </button>
  );
}
