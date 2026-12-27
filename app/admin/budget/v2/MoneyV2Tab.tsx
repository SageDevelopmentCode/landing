"use client";

import { useMemo, useState } from "react";
import { Plus } from "lucide-react";
import { useToast } from "@/app/_garden/toast";
import { buildEntries, defaultMonth, inMonths, monthRows, summarize } from "@/app/lib/budget/money-v2/analyze";
import { austinDate, periodLabel, previousPeriod } from "@/app/lib/budget/money-v2/period";
import { reviewBooks } from "@/app/lib/budget/money-v2/review";
import { EmptyState } from "@/app/parent/_garden/states";
import { PillTabs } from "@/app/parent/_garden/tabs";
import { btnSageSm } from "@/app/parent/_garden/ui";
import { TransactionDetailSidebar } from "../../components/TransactionDetailSidebar";
import type { BudgetExpense, BudgetLineItem, StripeTransaction } from "../parts";
import { DailyView } from "./DailyView";
import { InView } from "./InView";
import { MoneySheet, type Drill } from "./MoneySheet";
import { NeedsALook } from "./NeedsALook";
import { OutView } from "./OutView";
import { OverviewView } from "./OverviewView";
import { PeriodBar } from "./PeriodBar";
import { StatementView } from "./StatementView";
import { ExpenseTable, PaymentTable } from "./TransactionTables";
import { useBankCash } from "./useBankCash";
import type { ViewProps } from "./viewParts";

const VIEWS = [
  { value: "overview", label: "Overview" },
  { value: "out", label: "Money out" },
  { value: "in", label: "Money in" },
  { value: "daily", label: "Daily" },
  { value: "statement", label: "Statement" },
] as const;
type View = (typeof VIEWS)[number]["value"];

/**
 * Expenses & Revenue v2: money in and out together, for any mix of months.
 * The numbers come from app/lib/budget/money-v2; this file holds the choices (period, view, open sheet).
 */
export function MoneyV2Tab({
  expenses,
  transactions,
  lineItems,
  onRefresh,
}: {
  expenses: BudgetExpense[];
  transactions: StripeTransaction[];
  lineItems: BudgetLineItem[];
  /** Reload the books in the background. Resolves to false when it fails. */
  onRefresh: () => Promise<boolean>;
}) {
  const toast = useToast();
  const cash = useBankCash();
  const [today] = useState(() => austinDate(new Date()));
  const currentMonth = today.slice(0, 7);

  const entries = useMemo(() => buildEntries(expenses, transactions), [expenses, transactions]);
  const rows = useMemo(() => monthRows(entries, currentMonth), [entries, currentMonth]);
  const review = useMemo(() => reviewBooks(expenses, rows), [expenses, rows]);

  const [chosen, setChosen] = useState<string[] | null>(null);
  const [compare, setCompare] = useState(true);
  const [view, setView] = useState<View>("overview");
  const [drill, setDrill] = useState<Drill | null>(null);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [paymentId, setPaymentId] = useState<string | null>(null);

  const available = rows.map((r) => r.month);
  const kept = (chosen ?? []).filter((m) => available.includes(m));
  const months = kept.length > 0 ? kept : [defaultMonth(rows, currentMonth)];
  const previousMonths = previousPeriod(months, available);

  const refresh = async () => {
    if (await onRefresh()) return;
    toast.show({
      tone: "error",
      title: "Couldn't refresh the numbers",
      message: "Your change was saved, but this page may be out of date.",
      action: { label: "Try again", onClick: () => void refresh() },
    });
  };

  const addButton = (
    <button type="button" className={btnSageSm} onClick={() => setEditingId("new")}>
      <Plus className="h-4 w-4" aria-hidden="true" />
      Add expense
    </button>
  );

  const isMissing = (m: string) => rows.find((r) => r.month === m)?.expensesMissing ?? true;
  const period = inMonths(entries, months);
  const missing = months.filter(isMissing);
  const previousEntries = previousMonths ? inMonths(entries, previousMonths) : [];
  const viewProps: ViewProps = {
    months,
    label: periodLabel(months),
    period,
    all: entries,
    summary: summarize(period),
    previous:
      compare && previousMonths
        ? {
            label: periodLabel(previousMonths),
            entries: previousEntries,
            summary: summarize(previousEntries),
            costsReady: missing.length === 0 && !previousMonths.some(isMissing),
          }
        : null,
    rows,
    missing,
    today,
    currentMonth,
    open: setDrill,
    onPickMonth: (m) => setChosen([m]),
  };

  const editing = editingId === "new" ? "new" : (expenses.find((e) => e.id === editingId) ?? null);
  const payment = transactions.find((t) => t.id === paymentId) ?? null;

  return (
    <div className="flex flex-col gap-5">
      {entries.length === 0 ? (
        <EmptyState emoji="🌱" title="No money in or out yet" body="Add an expense, or wait for the first payment." action={addButton} />
      ) : (
        <>
          <PeriodBar
            rows={rows}
            months={months}
            currentMonth={currentMonth}
            onChange={setChosen}
            compare={compare}
            onCompare={setCompare}
            previous={previousMonths}
          />
          <div className="flex flex-wrap items-center justify-between gap-3">
            <PillTabs label="Views" size="sm" options={[...VIEWS]} value={view} onChange={setView} className="!mx-0 max-w-full !px-0" />
            {addButton}
          </div>

          <div role="tabpanel" aria-label={VIEWS.find((x) => x.value === view)?.label} className="flex min-w-0 flex-col gap-6">
            {view === "overview" ? (
              <>
                <NeedsALook review={review} onSaved={() => void refresh()} open={setDrill} />
                <OverviewView {...viewProps} cash={cash} />
              </>
            ) : null}
            {view === "out" ? (
              <>
                <OutView {...viewProps} lineItems={lineItems} />
                <ExpenseTable period={period} expenses={expenses} activeId={editingId} onOpen={setEditingId} />
              </>
            ) : null}
            {view === "in" ? (
              <>
                <InView {...viewProps} />
                <PaymentTable period={period} months={months} transactions={transactions} activeId={paymentId} onOpen={setPaymentId} />
              </>
            ) : null}
            {view === "daily" ? <DailyView {...viewProps} /> : null}
            {view === "statement" ? <StatementView {...viewProps} /> : null}
          </div>

          <details className="rounded-[22px] bg-white/70 px-4 py-1.5 text-sm font-semibold text-[var(--sf-soft)]">
            <summary className="cursor-pointer py-3 font-extrabold text-[var(--sf-ink)]">How these numbers work</summary>
            <ul className="mb-3 mt-1 flex list-disc flex-col gap-1.5 pl-5">
              <li>Payments count on the day they arrive in Austin. The Revenue tab uses UTC, so a payment made late on the last evening of a month can land in a different month there.</li>
              <li>When a family covers the card fee, only the amount the school asked for counts. Fees the school absorbs aren’t recorded, so real costs are slightly higher.</li>
              <li>Excluded payments are left out, the same as in the Revenue tab.</li>
              <li>Equipment, property, deposits and owner pay sit below the operating result, so one big purchase doesn’t hide what a normal month costs.</li>
              <li>Moving money to savings isn’t spending.</li>
            </ul>
          </details>
        </>
      )}

      <MoneySheet
        drill={drill}
        editing={editing}
        hidden={payment !== null}
        periodEntries={period}
        allEntries={entries}
        today={today}
        onClose={() => {
          setDrill(null);
          setEditingId(null);
        }}
        onEdit={setEditingId}
        onOpenPayment={setPaymentId}
        onSaved={() => void refresh()}
      />
      <TransactionDetailSidebar
        transaction={payment}
        onClose={() => setPaymentId(null)}
        onDeleted={() => {
          setPaymentId(null);
          void refresh();
        }}
        onExclusionToggled={() => void refresh()}
      />
    </div>
  );
}
