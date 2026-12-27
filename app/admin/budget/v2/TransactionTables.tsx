"use client";

import { useEffect, useMemo, useState, type ReactNode } from "react";
import { HandCoins, ReceiptText } from "lucide-react";
import { fetchBudgetParents } from "@/app/actions/fetchBudgetParents";
import { fetchBudgetStudents } from "@/app/actions/fetchBudgetStudents";
import {
  UNKNOWN_PAYER,
  excludedPayments,
  inMonths,
  isIn,
  isOut,
  isSpend,
  sumCents,
  type Entry,
  type InEntry,
  type OutEntry,
} from "@/app/lib/budget/money-v2/analyze";
import { COST_GROUPS, STREAMS, costGroup } from "@/app/lib/budget/money-v2/chart-of-accounts";
import { shortDate } from "@/app/lib/budget/money-v2/period";
import { EmptyState } from "@/app/parent/_garden/states";
import { Segmented } from "@/app/parent/_garden/tabs";
import { btnGhostSm } from "@/app/parent/_garden/ui";
import { PersonAvatar } from "../../_garden/avatar";
import { FilterBar, FilterChips, SearchField, ToggleSwitch } from "../../_garden/filters";
import { Panel } from "../../_garden/kit";
import { StatusPill } from "../../_garden/status";
import { DataTable, type DataColumn } from "../../_garden/table";
import { CATEGORY_EMOJI, type BudgetExpense, type StripeTransaction } from "../parts";
import { GROUP_COLOR, IN_COLOR, STREAM_COLOR, plural, usd, usdExact } from "./theme";
import { iconTint } from "./viewParts";

const PAGE = 50;
const SORTS = [
  { value: "newest", label: "Newest" },
  { value: "largest", label: "Largest" },
] as const;
type Sort = (typeof SORTS)[number]["value"];

type Listed = {
  /** False for rows that are listed but left out of the total. */
  counted: boolean;
  /** Everything the search box looks through, in lower case. */
  search: string;
};
type ExpenseRow = OutEntry & Listed & { notes: string; method: string; deductible: boolean };
type PaymentRow = InEntry & Listed & { payer: string; email: string; students: string };

const searchText = (cents: number, ...parts: string[]) => [...parts, usdExact(cents), (cents / 100).toFixed(2)].join(" ").toLowerCase();

/** Every expense in the period, including money moved to savings (listed, not counted). */
export function ExpenseTable({
  period,
  expenses,
  activeId,
  onOpen,
}: {
  period: Entry[];
  expenses: BudgetExpense[];
  activeId: string | null;
  onOpen: (id: string) => void;
}) {
  const rows = useMemo(() => {
    const byId = new Map(expenses.map((e) => [e.id, e]));
    return period.filter(isOut).map((e): ExpenseRow => {
      const raw = byId.get(e.id);
      const notes = raw?.notes?.trim() ?? "";
      const method = raw?.payment_method?.trim() ?? "";
      return {
        ...e,
        notes,
        method,
        deductible: raw?.tax_deductible ?? false,
        counted: isSpend(e),
        search: searchText(e.cents, e.title, e.vendor, e.category, costGroup(e.group).label, e.account, method, notes),
      };
    });
  }, [period, expenses]);

  const pills = (e: ExpenseRow) => (
    <>
      {e.deductible ? <StatusPill tint="mint" size="xs">Tax ded.</StatusPill> : null}
      {e.counted ? null : <StatusPill tint="butter" size="xs">Not counted</StatusPill>}
    </>
  );
  const emoji = (e: ExpenseRow) => CATEGORY_EMOJI[e.category] ?? costGroup(e.group).emoji;

  return (
    <Ledger
      id="v2-all-expenses"
      title="All expenses"
      icon={<ReceiptText className="h-5 w-5" />}
      tint={iconTint.peach}
      noun="expense"
      rows={rows}
      groupLabel="Cost group"
      groups={COST_GROUPS.map((g) => ({ id: g.id, label: g.label, color: GROUP_COLOR[g.id] }))}
      groupOf={(e) => e.group}
      activeId={activeId}
      onOpen={onOpen}
      rowLabel={(e) => `Edit ${e.title}, ${usdExact(e.cents)}`}
      columns={[
        {
          key: "name",
          label: "Expense",
          render: (e) => (
            <span className="flex min-w-0 items-center gap-3">
              <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-[var(--sf-cream)] text-lg" aria-hidden="true">
                {emoji(e)}
              </span>
              <span className="min-w-0">
                <span className="flex min-w-0 items-center gap-2">
                  <span className="truncate text-[15px] font-extrabold" title={e.title}>
                    {e.title}
                  </span>
                  <span className="flex shrink-0 gap-1">{pills(e)}</span>
                </span>
                {e.notes ? (
                  <span className="block truncate text-xs font-semibold text-[var(--sf-soft)]" title={e.notes}>
                    {e.notes}
                  </span>
                ) : null}
              </span>
            </span>
          ),
        },
        { key: "category", label: "Category", width: "23%", render: (e) => <Dotted color={GROUP_COLOR[e.group]}>{e.category}</Dotted> },
        {
          key: "account",
          label: "Paid with",
          width: "17%",
          render: (e) => (
            <span className="block truncate font-semibold text-[var(--sf-soft)]" title={e.method || undefined}>
              {e.account}
            </span>
          ),
        },
        {
          key: "amount",
          label: "Amount",
          width: "8.5rem",
          align: "right",
          render: (e) => <span className={`text-[15px] font-extrabold tabular-nums ${e.counted ? "" : "text-[var(--sf-soft)]"}`}>{usdExact(e.cents)}</span>,
        },
      ]}
      renderCard={(e) => (
        <Card
          lead={<span className="w-7 text-center text-xl">{emoji(e)}</span>}
          title={e.title}
          sub={e.notes}
          amount={<span className={e.counted ? "" : "text-[var(--sf-soft)]"}>{usdExact(e.cents)}</span>}
          color={GROUP_COLOR[e.group]}
          meta={`${shortDate(e.date)} · ${e.category} · ${e.account}`}
          pills={e.deductible || !e.counted ? pills(e) : null}
        />
      )}
    />
  );
}

type Parent = { name: string; email: string };
/** `parents` is keyed by id and by lower-case email, since many payments only have an email. */
type Names = { students: Map<string, string>; parents: Map<string, Parent> };

/** Every payment in the period. Excluded ones can be shown too, but never count. */
export function PaymentTable({
  period,
  months,
  transactions,
  activeId,
  onOpen,
}: {
  period: Entry[];
  months: string[];
  transactions: StripeTransaction[];
  activeId: string | null;
  onOpen: (id: string) => void;
}) {
  const [names, setNames] = useState<Names | null>(null);
  const [showExcluded, setShowExcluded] = useState(false);

  useEffect(() => {
    let stale = false;
    void Promise.all([fetchBudgetStudents().catch(() => []), fetchBudgetParents().catch(() => [])]).then(([students, parents]) => {
      if (stale) return;
      setNames({
        students: new Map(students.map((s) => [s.id, s.child_legal_name?.trim() ?? ""])),
        parents: new Map(
          parents.flatMap((p): [string, Parent][] => {
            const parent = { name: p.full_name?.trim() ?? "", email: p.email?.trim() ?? "" };
            return parent.email ? [[p.id, parent], [parent.email.toLowerCase(), parent]] : [[p.id, parent]];
          }),
        ),
      });
    });
    return () => {
      stale = true;
    };
  }, []);

  const excluded = useMemo(() => inMonths(excludedPayments(transactions), months), [transactions, months]);
  const rows = useMemo(() => {
    const byId = new Map(transactions.map((t) => [t.id, t]));
    const toRow = (e: InEntry, counted: boolean): PaymentRow => {
      const raw = byId.get(e.id);
      const meta = (raw?.metadata ?? {}) as Record<string, string | undefined>;
      const paidBy = raw?.payer_email?.trim() ?? "";
      const parent = names?.parents.get(paidBy.toLowerCase()) ?? names?.parents.get(raw?.parent_id ?? meta.parent_id ?? "");
      const email = paidBy || parent?.email || "";
      const payer = raw?.payer_name?.trim() || parent?.name || email || UNKNOWN_PAYER;
      const ids = [raw?.student_id, ...(meta.sibling_student_ids?.split(",") ?? [])].filter((id): id is string => !!id);
      const found = [...new Set(ids)].map((id) => names?.students.get(id)).filter(Boolean);
      const students = ids.length === 0 ? "—" : names === null ? "…" : found.join(", ") || "Name unavailable";
      return {
        ...e,
        counted,
        payer,
        email: email.toLowerCase() === payer.toLowerCase() ? "" : email,
        students,
        search: searchText(e.cents, payer, email, students, e.typeLabel, streamLabel(e)),
      };
    };
    return [...period.filter(isIn).map((e) => toRow(e, true)), ...(showExcluded ? excluded.map((e) => toRow(e, false)) : [])];
  }, [period, excluded, showExcluded, transactions, names]);

  const amount = (e: PaymentRow) => (
    <span className="tabular-nums" style={{ color: e.counted ? IN_COLOR : "var(--sf-soft)" }}>
      {e.cents < 0 ? "" : "+"}
      {usdExact(e.cents)}
    </span>
  );
  const excludedPill = (e: PaymentRow) => (e.counted ? null : <StatusPill tint="butter" size="xs">Excluded</StatusPill>);

  return (
    <Ledger
      id="v2-all-payments"
      title="All payments"
      icon={<HandCoins className="h-5 w-5" />}
      tint={iconTint.mint}
      noun="payment"
      rows={rows}
      groupLabel="Came from"
      groups={STREAMS.map((s) => ({ id: s.id, label: s.label, color: STREAM_COLOR[s.id] }))}
      groupOf={(e) => e.stream}
      activeId={activeId}
      onOpen={onOpen}
      rowLabel={(e) => `Open payment from ${e.payer}, ${usdExact(e.cents)}`}
      extraFilter={
        excluded.length > 0
          ? {
              on: showExcluded,
              clear: () => setShowExcluded(false),
              control: <ToggleSwitch checked={showExcluded} onChange={setShowExcluded} label={`Show excluded (${excluded.length})`} className="self-start" />,
            }
          : undefined
      }
      columns={[
        {
          key: "payer",
          label: "Payer",
          render: (e) => (
            <span className="flex min-w-0 items-center gap-3">
              <PersonAvatar id={e.familyKey} name={e.payer} size="md" />
              <span className="min-w-0">
                <span className="flex min-w-0 items-center gap-2">
                  <span className="truncate text-[15px] font-extrabold" title={e.payer}>
                    {e.payer}
                  </span>
                  {excludedPill(e)}
                </span>
                {e.email ? (
                  <span className="block truncate text-xs font-semibold text-[var(--sf-soft)]" title={e.email}>
                    {e.email}
                  </span>
                ) : null}
              </span>
            </span>
          ),
        },
        {
          key: "for",
          label: "For",
          width: "23%",
          render: (e) => (
            <Dotted color={STREAM_COLOR[e.stream]} sub={e.typeLabel}>
              {streamLabel(e)}
            </Dotted>
          ),
        },
        {
          key: "student",
          label: "Student",
          width: "20%",
          render: (e) => (
            <span className="line-clamp-2 font-semibold text-[var(--sf-soft)]" title={e.students}>
              {e.students}
            </span>
          ),
        },
        { key: "amount", label: "Amount", width: "8.5rem", align: "right", render: (e) => <span className="text-[15px] font-extrabold">{amount(e)}</span> },
      ]}
      renderCard={(e) => (
        <Card
          lead={<PersonAvatar id={e.familyKey} name={e.payer} />}
          title={e.payer}
          sub={e.students === "—" ? "" : e.students}
          amount={amount(e)}
          color={STREAM_COLOR[e.stream]}
          meta={`${shortDate(e.date)} · ${e.typeLabel}`}
          pills={excludedPill(e)}
        />
      )}
    />
  );
}

const STREAM_LABEL = new Map(STREAMS.map((s) => [s.id, s.label]));
const streamLabel = (e: InEntry) => STREAM_LABEL.get(e.stream) ?? "Other";

type Group = { id: string; label: string; color: string };

/** The shared frame: total, search, group chips, sort, and a table that shows each date once. */
function Ledger<T extends Entry & Listed>({
  id,
  title,
  icon,
  tint,
  noun,
  rows,
  groupLabel,
  groups,
  groupOf,
  activeId,
  onOpen,
  rowLabel,
  columns,
  renderCard,
  extraFilter,
}: {
  id: string;
  title: string;
  icon: ReactNode;
  tint: string;
  /** "expense" or "payment". */
  noun: string;
  rows: T[];
  groupLabel: string;
  groups: Group[];
  groupOf: (row: T) => string;
  activeId: string | null;
  onOpen: (id: string) => void;
  rowLabel: (row: T) => string;
  /** Every column after the date. */
  columns: DataColumn<T>[];
  renderCard: (row: T) => ReactNode;
  extraFilter?: { on: boolean; clear: () => void; control: ReactNode };
}) {
  const [query, setQuery] = useState("");
  const [pickedGroup, setPickedGroup] = useState("all");
  const [sort, setSort] = useState<Sort>("newest");
  const [page, setPage] = useState({ key: "", limit: PAGE });

  if (rows.length === 0 && !extraFilter) return null;

  const counts = new Map<string, number>();
  for (const r of rows) counts.set(groupOf(r), (counts.get(groupOf(r)) ?? 0) + 1);
  const usedGroups = groups.filter((g) => counts.has(g.id));
  // A group picked in one month may not exist in the next.
  const group = counts.has(pickedGroup) ? pickedGroup : "all";

  const words = query.trim().toLowerCase().split(/\s+/).filter(Boolean);
  const found = rows.filter((r) => (group === "all" || groupOf(r) === group) && words.every((w) => r.search.includes(w)));
  const byDate = (a: T, b: T) => b.date.localeCompare(a.date) || a.id.localeCompare(b.id);
  const sorted = [...found].sort(sort === "largest" ? (a, b) => b.cents - a.cents || byDate(a, b) : byDate);

  // Back to the first page whenever the list itself changes, but not when a row is edited.
  const months = [...new Set(rows.map((r) => r.month))].sort().join();
  const pageKey = [months, group, sort, ...words].join("|");
  const limit = page.key === pageKey ? page.limit : PAGE;
  const shown = sorted.slice(0, limit);
  const dated = new Set(shown.filter((r, i) => sort === "largest" || r.date !== shown[i - 1]?.date).map((r) => r.id));

  const counted = found.filter((r) => r.counted);
  const uncounted = found.length - counted.length;
  const clearFilters = () => {
    setPickedGroup("all");
    extraFilter?.clear();
  };

  const sortControl = <Segmented label="Sort" options={[...SORTS]} value={sort} onChange={setSort} />;

  return (
    // The table header sticks just under the pinned month bar (PeriodBar, 104px tall at lg).
    <div className="flex min-w-0 flex-col gap-3 [--table-top:103px]">
      <Panel
        id={id}
        title={title}
        icon={icon}
        tint={tint}
        note={
          <span role="status">
            {usd(sumCents(counted))} in {plural(counted.length, noun)}
            {uncounted > 0 ? ` · ${uncounted} not counted` : ""}
          </span>
        }
        action={<div className="mr-2 mt-1 max-md:hidden">{sortControl}</div>}
      >
        <FilterBar
          search={<SearchField label={`Search ${noun}s`} placeholder={`Search ${noun}s…`} value={query} onChange={setQuery} />}
          activeCount={(group === "all" ? 0 : 1) + (extraFilter?.on ? 1 : 0)}
          resultCount={found.length}
          resultNoun={found.length === 1 ? noun : `${noun}s`}
          onClear={clearFilters}
        >
          <div className="md:hidden">{sortControl}</div>
          {usedGroups.length > 1 ? (
            <FilterChips
              label={groupLabel}
              options={[
                { value: "all", label: "All", count: rows.length },
                ...usedGroups.map((g) => ({
                  value: g.id,
                  label: (
                    <span className="inline-flex items-center gap-1.5">
                      <span className="h-2.5 w-2.5 shrink-0 rounded-[3px]" style={{ backgroundColor: g.color }} aria-hidden="true" />
                      {g.label}
                    </span>
                  ),
                  count: counts.get(g.id),
                })),
              ]}
              isActive={(value) => value === group}
              onToggle={(value) => setPickedGroup(value === group ? "all" : value)}
            />
          ) : null}
          {extraFilter?.control}
        </FilterBar>
      </Panel>

      {shown.length === 0 ? (
        rows.length > 0 ? (
          <EmptyState
            emoji="🔎"
            title="No matches"
            body="Try a different search or filter."
            action={
              <button
                type="button"
                className={btnGhostSm}
                onClick={() => {
                  setQuery("");
                  setPickedGroup("all");
                }}
              >
                Clear search
              </button>
            }
          />
        ) : null
      ) : (
        <DataTable
          caption={title}
          columns={[{ key: "date", label: "Date", width: "5.25rem", render: (r) => <DateTile date={r.date} hidden={!dated.has(r.id)} /> }, ...columns]}
          rows={shown}
          rowKey={(r) => r.id}
          rowLabel={rowLabel}
          onRowClick={(r) => onOpen(r.id)}
          activeKey={activeId}
          cardsBelow="lg"
          rowTone={(r) => (r.counted ? undefined : "bg-[var(--sf-ink)]/[0.03]")}
          renderCard={renderCard}
        />
      )}

      {sorted.length > limit ? (
        <button type="button" className={`${btnGhostSm} self-center`} onClick={() => setPage({ key: pageKey, limit: limit + PAGE })}>
          Show {Math.min(PAGE, sorted.length - limit)} more
          <span className="font-semibold text-[var(--sf-soft)]">
            ({shown.length} of {sorted.length})
          </span>
        </button>
      ) : null}
    </div>
  );
}

/** A small calendar tile. Rows later the same day keep the date for screen readers only. */
function DateTile({ date, hidden }: { date: string; hidden: boolean }) {
  if (hidden) return <span className="sr-only">{shortDate(date)}</span>;
  const [month, day] = shortDate(date).split(" ");
  return (
    <span className="flex h-12 w-12 flex-col items-center justify-center rounded-2xl bg-[var(--sf-cream)] ring-1 ring-[var(--sf-ink)]/[0.06]" title={date}>
      <span className="text-[10px] font-extrabold uppercase leading-none text-[var(--sf-coral-deep)]">{month}</span>{" "}
      <span className="sf-display text-lg leading-tight tabular-nums">{day}</span>
    </span>
  );
}

/** A name with its chart colour, and an optional second line. */
function Dotted({ color, sub, children }: { color: string; sub?: string; children: string }) {
  return (
    <span className="flex min-w-0 items-baseline gap-2">
      <span className="h-2.5 w-2.5 shrink-0 rounded-[3px]" style={{ backgroundColor: color }} aria-hidden="true" />
      <span className="min-w-0">
        <span className="block truncate font-bold" title={children}>
          {children}
        </span>
        {sub && sub !== children ? <span className="block truncate text-xs font-semibold text-[var(--sf-soft)]">{sub}</span> : null}
      </span>
    </span>
  );
}

function Card({
  lead,
  title,
  sub,
  amount,
  color,
  meta,
  pills,
}: {
  lead: ReactNode;
  title: string;
  sub: string;
  amount: ReactNode;
  color: string;
  meta: string;
  pills: ReactNode;
}) {
  return (
    <span className="flex min-w-0 items-start gap-3">
      <span className="shrink-0" aria-hidden="true">
        {lead}
      </span>
      <span className="flex min-w-0 flex-1 flex-col gap-1">
        <span className="flex min-w-0 items-baseline justify-between gap-3">
          <span className="min-w-0 truncate text-[15px] font-extrabold">{title}</span>
          <span className="shrink-0 text-[15px] font-extrabold tabular-nums">{amount}</span>
        </span>
        {sub ? <span className="block truncate text-sm font-semibold text-[var(--sf-soft)]">{sub}</span> : null}
        <span className="flex min-w-0 items-baseline gap-1.5 text-xs font-bold text-[var(--sf-soft)]">
          <span className="h-2 w-2 shrink-0 rounded-[3px]" style={{ backgroundColor: color }} aria-hidden="true" />
          <span className="min-w-0">{meta}</span>
        </span>
        {pills ? <span className="flex flex-wrap gap-1">{pills}</span> : null}
      </span>
    </span>
  );
}
