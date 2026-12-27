"use client";

import { useEffect, useRef, useState } from "react";
import { isOut, sumCents, type Entry } from "@/app/lib/budget/money-v2/analyze";
import { costGroup } from "@/app/lib/budget/money-v2/chart-of-accounts";
import { shortDate } from "@/app/lib/budget/money-v2/period";
import { EmptyState } from "@/app/parent/_garden/states";
import { Segmented } from "@/app/parent/_garden/tabs";
import { btnGhostSm } from "@/app/parent/_garden/ui";
import AdminSheet from "../../_garden/AdminSheet";
import { SearchField } from "../../_garden/filters";
import { CATEGORY_EMOJI, type BudgetExpense } from "../parts";
import { plural, usdExact } from "./theme";
import { useExpenseForm } from "./useExpenseForm";

/** A question about the books ("Rent in November") whose answer is a list of transactions. */
export type Drill = {
  title: string;
  note?: string;
  icon?: string;
  match: (e: Entry) => boolean;
  /** Look at the whole history instead of the chosen months. */
  everything?: boolean;
};

const PAGE = 60;

/**
 * One sheet for the transactions behind any number, and for adding or editing an expense.
 * Entries are matched live, so an edit shows up as soon as the books reload.
 */
export function MoneySheet({
  drill,
  editing,
  hidden,
  periodEntries,
  allEntries,
  today,
  onClose,
  onEdit,
  onOpenPayment,
  onSaved,
}: {
  drill: Drill | null;
  editing: BudgetExpense | "new" | null;
  /** Step aside while the payment drawer is open. */
  hidden: boolean;
  periodEntries: Entry[];
  allEntries: Entry[];
  today: string;
  onClose: () => void;
  onEdit: (id: string | null) => void;
  onOpenPayment: (id: string) => void;
  onSaved: () => void;
}) {
  const [query, setQuery] = useState("");
  const [sort, setSort] = useState<"newest" | "largest">("newest");
  const [limit, setLimit] = useState(PAGE);
  const [shownDrill, setShownDrill] = useState<Drill | null>(null);

  if (drill !== shownDrill) {
    setShownDrill(drill);
    setQuery("");
    setLimit(PAGE);
  }

  // The list and the form share one sheet. Swapping them removes the button that had focus, which would
  // leave Esc and Tab dead, and would keep the other one's scroll position.
  const bodyRef = useRef<HTMLDivElement>(null);
  const listScroll = useRef(0);
  const editingKey = editing === "new" ? "new" : (editing?.id ?? null);
  useEffect(() => {
    const body = bodyRef.current;
    if (!body) return;
    body.scrollTop = editingKey ? 0 : listScroll.current;
    const panel = body.closest<HTMLElement>('[role="dialog"]');
    if (panel && !panel.contains(document.activeElement)) panel.focus({ preventScroll: true });
  }, [editingKey]);

  const form = useExpenseForm({
    target: editing,
    today,
    onSaved,
    onDone: () => (drill ? onEdit(null) : onClose()),
  });

  if (editing) {
    return (
      <>
        <AdminSheet
          isOpen={!hidden}
          onClose={() => form.leave(onClose)}
          onBack={drill ? () => form.leave(() => onEdit(null)) : undefined}
          backLabel="Back to transactions"
          title={form.title}
          note={form.note}
          icon="🧾"
          footer={form.footer}
          bodyRef={bodyRef}
        >
          {form.body}
        </AdminSheet>
        {form.dialogs}
      </>
    );
  }

  const matched = drill ? (drill.everything ? allEntries : periodEntries).filter(drill.match) : [];
  const q = query.trim().toLowerCase();
  const found = q
    ? matched.filter((e) => `${e.title} ${isOut(e) ? `${e.category} ${e.vendor} ${e.account}` : e.typeLabel}`.toLowerCase().includes(q))
    : matched;
  const sorted = sort === "largest" ? [...found].sort((a, b) => b.cents - a.cents) : found;
  const moneyIn = sumCents(found.filter((e) => e.kind === "in"));
  const moneyOut = sumCents(found.filter(isOut));

  return (
    <>
      <AdminSheet
        isOpen={drill !== null && !hidden}
        onClose={onClose}
        title={drill?.title ?? ""}
        note={drill?.note}
        icon={drill?.icon ?? "🔎"}
        bodyRef={bodyRef}
        toolbar={
          <div className="flex flex-col gap-3">
            <div className="flex flex-wrap items-baseline gap-x-4 gap-y-1 rounded-2xl bg-white px-4 py-3 ring-1 ring-[var(--sf-ink)]/[0.06]">
              {moneyIn !== 0 || moneyOut === 0 ? (
                <p className="text-sm font-bold text-[var(--sf-soft)]">
                  In <span className="sf-display ml-1 text-xl tabular-nums text-[var(--sf-ink)]">{usdExact(moneyIn)}</span>
                </p>
              ) : null}
              {moneyOut !== 0 ? (
                <p className="text-sm font-bold text-[var(--sf-soft)]">
                  Out <span className="sf-display ml-1 text-xl tabular-nums text-[var(--sf-ink)]">{usdExact(moneyOut)}</span>
                </p>
              ) : null}
              <p className="ml-auto text-sm font-bold text-[var(--sf-soft)]">{plural(found.length, "transaction")}</p>
            </div>
            {matched.length > 6 ? (
              <div className="flex flex-wrap items-center gap-2">
                <SearchField label="Search transactions" value={query} onChange={setQuery} className="min-w-[180px] flex-1" />
                <Segmented
                  label="Sort"
                  options={[
                    { value: "newest", label: "Newest" },
                    { value: "largest", label: "Largest" },
                  ]}
                  value={sort}
                  onChange={setSort}
                />
              </div>
            ) : null}
          </div>
        }
      >
        {sorted.length === 0 ? (
          <EmptyState emoji="🌿" title={q ? "No matches" : "Nothing here"} body={q ? "Try a different search." : "No transactions for this."} />
        ) : (
          <ul className="flex flex-col gap-1.5">
            {sorted.slice(0, limit).map((e) => (
              <li key={`${e.kind}${e.id}`}>
                <button
                  type="button"
                  onClick={() => {
                    listScroll.current = bodyRef.current?.scrollTop ?? 0;
                    if (isOut(e)) onEdit(e.id);
                    else onOpenPayment(e.id);
                  }}
                  className="flex min-h-14 w-full items-center gap-3 rounded-2xl bg-white px-3 py-2.5 text-left ring-1 ring-[var(--sf-ink)]/[0.06] transition hover:ring-[var(--sf-ink)]/25 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-[var(--sf-sky)] cursor-pointer"
                >
                  <span className="w-6 shrink-0 text-center text-lg" aria-hidden="true">
                    {isOut(e) ? (CATEGORY_EMOJI[e.category] ?? costGroup(e.group).emoji) : "💚"}
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-sm font-extrabold">{e.title}</span>
                    <span className="block truncate text-xs font-semibold text-[var(--sf-soft)]">
                      {shortDate(e.date)} · {isOut(e) ? `${e.category} · ${e.account}` : e.typeLabel}
                    </span>
                  </span>
                  <span className={`shrink-0 text-sm font-extrabold tabular-nums ${isOut(e) ? "" : "text-[#2f7a4d]"}`}>
                    {isOut(e) ? `−${usdExact(e.cents)}` : `+${usdExact(e.cents)}`}
                  </span>
                </button>
              </li>
            ))}
          </ul>
        )}
        {sorted.length > limit ? (
          <button type="button" className={`${btnGhostSm} mt-4 w-full`} onClick={() => setLimit((n) => n + PAGE)}>
            Show {Math.min(PAGE, sorted.length - limit)} more
          </button>
        ) : null}
      </AdminSheet>
      {form.dialogs}
    </>
  );
}
