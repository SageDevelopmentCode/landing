"use client";

import { useState } from "react";
import { BarChart3, ChevronDown, ClipboardCheck, CreditCard, ListTree, Repeat, Store } from "lucide-react";
import { isSpend, planRows, sumCents, totalsBy, vendorRows, type OutEntry } from "@/app/lib/budget/money-v2/analyze";
import { COST_GROUPS, PERSONAL_ACCOUNT, type CostGroup } from "@/app/lib/budget/money-v2/chart-of-accounts";
import { EmptyState } from "@/app/parent/_garden/states";
import { Panel, PanelEmpty, Rise } from "../../_garden/kit";
import { CATEGORY_EMOJI, type BudgetLineItem } from "../parts";
import { RankedBars } from "./charts/RankedBars";
import { TimeChart } from "./charts/TimeChart";
import { Delta, iconTint, monthPoints, type ViewProps } from "./viewParts";
import { GROUP_COLOR, OUT_COLOR, percent, plural, usd } from "./theme";

const SPEND_GROUPS = COST_GROUPS.filter((g) => g.section !== "aside");
const rowCls =
  "flex w-full min-h-12 items-center gap-3 rounded-xl px-2 py-2 text-left transition hover:bg-[var(--sf-cream)] focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-[var(--sf-sky)] cursor-pointer";

export function OutView({ lineItems, ...v }: ViewProps & { lineItems: BudgetLineItem[] }) {
  const spend = v.period.filter(isSpend);
  const total = sumCents(spend);
  if (spend.length === 0) {
    return <EmptyState emoji="📥" title="No expenses here yet" body={`Nothing has been recorded for ${v.label}.`} />;
  }

  const groups = SPEND_GROUPS.filter((g) => v.summary.groups[g.id] !== 0);
  const vendors = vendorRows(v.period, v.all);
  const recurring = vendors.filter((x) => x.recurring);
  const recurringCents = sumCents(recurring);
  const readyMonths = v.months.length - v.missing.length;
  const plan = planRows(lineItems, v.period, readyMonths).filter((r) => r.planned > 0 || r.actual > 0);
  const accounts = [...totalsBy(spend, (e) => e.account)].sort((a, b) => b[1] - a[1]);
  const usedGroups = SPEND_GROUPS.filter((g) => v.rows.some((r) => r.groups[g.id] > 0));

  const openVendor = (vendor: string) => v.open({ title: vendor, note: v.label, icon: "🏷️", match: (e) => isSpend(e) && e.vendor === vendor });

  return (
    <div className="flex flex-col gap-6">
      <div className="grid grid-cols-1 items-start gap-6 xl:grid-cols-[minmax(0,1.1fr)_minmax(0,1fr)]">
        <Panel
          id="v2-breakdown"
          title="Expense breakdown"
          icon={<ListTree className="h-5 w-5" />}
          tint={iconTint.peach}
          note={`${usd(total)} in ${plural(spend.length, "expense")}`}
        >
          <SplitBar groups={groups} amounts={v.summary.groups} total={total} />
          <ul className="mt-3 flex flex-col gap-1">
            {groups.map((g) => (
              <GroupRow key={g.id} group={g} entries={spend.filter((e) => e.group === g.id)} total={total} view={v} onVendor={openVendor} />
            ))}
          </ul>
        </Panel>

        <Panel id="v2-groups-month" title="Costs by month" icon={<BarChart3 className="h-5 w-5" />} tint={iconTint.sky}>
          <TimeChart
            label="Money out by cost group and month"
            mode="stacked"
            height={300}
            series={usedGroups.map((g) => ({ id: g.id, label: g.label, color: GROUP_COLOR[g.id] }))}
            points={monthPoints(v.rows, v.months, (r) => r.groups)}
            onSelect={v.onPickMonth}
          />
        </Panel>
      </div>

      <Rise>
        <div className="grid grid-cols-1 items-start gap-6 xl:grid-cols-2">
          <Panel id="v2-vendors" title="Who we paid" icon={<Store className="h-5 w-5" />} tint={iconTint.lav} note={plural(vendors.length, "vendor")}>
            <RankedBars
              label="Vendors, largest first"
              color={OUT_COLOR}
              total={total}
              rows={vendors.map((x) => ({
                key: x.vendor,
                label: x.vendor,
                cents: x.cents,
                detail: `${x.category} · ${plural(x.count, "payment")}`,
                onSelect: () => openVendor(x.vendor),
              }))}
            />
          </Panel>
          <div className="flex flex-col gap-6">
            <Panel id="v2-recurring" title="Recurring vs. one-time" icon={<Repeat className="h-5 w-5" />} tint={iconTint.butter}>
              <SplitBar
                groups={[
                  { id: "recurring", label: "Recurring" },
                  { id: "once", label: "One-time or occasional" },
                ]}
                amounts={{ recurring: recurringCents, once: total - recurringCents }}
                colors={{ recurring: "#3b78c2", once: "#b8b3a7" }}
                total={total}
                showAmounts
              />
              <p className="mt-3 text-sm font-semibold text-[var(--sf-soft)]">
                Recurring means a vendor paid in at least 3 months, and in most months since they first appeared.
              </p>
            </Panel>
            <Panel id="v2-accounts" title="Which account paid" icon={<CreditCard className="h-5 w-5" />} tint={iconTint.mint}>
              <RankedBars
                label="Accounts, largest first"
                color={OUT_COLOR}
                total={total}
                rows={accounts.map(([account, cents]) => ({
                  key: account,
                  label: account,
                  cents,
                  detail: account === PERSONAL_ACCOUNT ? "May need paying back" : undefined,
                  onSelect: () => v.open({ title: account, note: v.label, icon: "💳", match: (e) => isSpend(e) && e.account === account }),
                }))}
              />
            </Panel>
          </div>
        </div>
      </Rise>

      <Rise>
        <Panel
          id="v2-plan"
          title="Planned vs. actual"
          icon={<ClipboardCheck className="h-5 w-5" />}
          note={readyMonths === 1 ? "one month of today’s budget" : `today’s monthly budget × ${readyMonths}`}
        >
          {plan.length === 0 ? (
            <PanelEmpty>No budget lines yet. Add them in the Budget tab.</PanelEmpty>
          ) : (
            <ul className="grid grid-cols-1 gap-x-8 gap-y-1 lg:grid-cols-2">
              {plan.map((r) => {
                const over = r.actual > r.planned;
                const scale = Math.max(r.planned, r.actual, 1);
                return (
                  <li key={r.category} className="min-w-0">
                    <button type="button" className={`${rowCls} !block`} onClick={() => v.open({ title: r.category, note: v.label, icon: CATEGORY_EMOJI[r.category], match: (e) => e.kind === "out" && e.category === r.category })}>
                      <span className="flex items-baseline justify-between gap-3 text-sm">
                        <span className="min-w-0 truncate font-bold">{r.category}</span>
                        <span className="shrink-0 font-extrabold tabular-nums">
                          {usd(r.actual)} <span className="font-semibold text-[var(--sf-soft)]">of {usd(r.planned)}</span>
                        </span>
                      </span>
                      <span className="relative mt-1.5 block h-2 rounded-full bg-[var(--sf-ink)]/[0.06]">
                        <span className="block h-full rounded-full" style={{ width: `${(r.actual / scale) * 100}%`, backgroundColor: over ? OUT_COLOR : "#6b9474" }} />
                        {r.planned > 0 ? <span className="absolute -top-0.5 h-3 w-0.5 bg-[var(--sf-ink)]" style={{ left: `calc(${(r.planned / scale) * 100}% - 2px)` }} /> : null}
                      </span>
                      <span className={`mt-1 block text-xs font-bold ${over ? "text-[#b4493e]" : "text-[var(--sf-soft)]"}`}>
                        {r.planned === 0 ? "Not in the budget" : over ? `${usd(r.actual - r.planned)} over` : `${usd(r.planned - r.actual)} left`}
                      </span>
                    </button>
                  </li>
                );
              })}
            </ul>
          )}
        </Panel>
      </Rise>
    </div>
  );
}

/** One bar split by share. The names and amounts sit right next to it, so it carries no text. */
function SplitBar<T extends string>({
  groups,
  amounts,
  total,
  colors,
  showAmounts = false,
}: {
  groups: { id: T; label: string }[];
  amounts: Record<T, number>;
  total: number;
  colors?: Record<T, string>;
  showAmounts?: boolean;
}) {
  const colorOf = (id: T) => colors?.[id] ?? GROUP_COLOR[id as unknown as keyof typeof GROUP_COLOR];
  return (
    <>
      <div className="flex h-4 gap-0.5 overflow-hidden rounded-full" aria-hidden="true">
        {groups.map((g) => (amounts[g.id] > 0 ? <span key={g.id} style={{ flexGrow: amounts[g.id], backgroundColor: colorOf(g.id) }} /> : null))}
      </div>
      {showAmounts ? (
        <dl className="mt-3 grid grid-cols-2 gap-3">
          {groups.map((g) => (
            <div key={g.id}>
              <dt className="flex items-center gap-1.5 text-xs font-bold text-[var(--sf-soft)]">
                <span className="h-2.5 w-2.5 shrink-0 rounded-[3px]" style={{ backgroundColor: colorOf(g.id) }} aria-hidden="true" />
                {g.label}
              </dt>
              <dd className="sf-display text-2xl tabular-nums">
                {usd(amounts[g.id])} <span className="text-sm text-[var(--sf-soft)]">{percent(amounts[g.id], total)}</span>
              </dd>
            </div>
          ))}
        </dl>
      ) : null}
    </>
  );
}

function GroupRow({ group, entries, total, view, onVendor }: { group: CostGroup; entries: OutEntry[]; total: number; view: ViewProps; onVendor: (vendor: string) => void }) {
  const [open, setOpen] = useState(false);
  const cents = sumCents(entries);
  const categories = [...totalsBy(entries, (e) => e.category)].sort((a, b) => b[1] - a[1]);
  const previous = view.previous?.costsReady ? view.previous : null;

  return (
    <li>
      <button type="button" aria-expanded={open} onClick={() => setOpen((o) => !o)} className={rowCls}>
        <span className="h-3 w-3 shrink-0 rounded-[4px]" style={{ backgroundColor: GROUP_COLOR[group.id] }} aria-hidden="true" />
        <span className="min-w-0 flex-1">
          <span className="block truncate text-[15px] font-extrabold">{group.label}</span>
          {previous ? <Delta now={cents} before={previous.summary.groups[group.id]} better="down" versus={previous.label} /> : null}
        </span>
        <span className="shrink-0 text-right">
          <span className="block text-[15px] font-extrabold tabular-nums">{usd(cents)}</span>
          <span className="block text-xs font-bold text-[var(--sf-soft)]">{percent(cents, total)}</span>
        </span>
        <ChevronDown className={`h-4 w-4 shrink-0 text-[var(--sf-soft)] transition-transform ${open ? "" : "-rotate-90"}`} aria-hidden="true" />
      </button>
      {open ? (
        <ul className="mb-2 ml-3.5 flex flex-col border-l-2 border-[var(--sf-ink)]/10 pl-3">
          {categories.map(([category, amount]) => (
            <CategoryRow key={category} category={category} cents={amount} entries={entries.filter((e) => e.category === category)} view={view} onVendor={onVendor} />
          ))}
        </ul>
      ) : null}
    </li>
  );
}

function CategoryRow({ category, cents, entries, view, onVendor }: { category: string; cents: number; entries: OutEntry[]; view: ViewProps; onVendor: (vendor: string) => void }) {
  const [open, setOpen] = useState(false);
  const vendors = [...totalsBy(entries, (e) => e.vendor)].sort((a, b) => b[1] - a[1]);
  const top = vendors.slice(0, 6);

  return (
    <li>
      <button type="button" aria-expanded={open} onClick={() => setOpen((o) => !o)} className={rowCls}>
        <span aria-hidden="true">{CATEGORY_EMOJI[category] ?? "💰"}</span>
        <span className="min-w-0 flex-1 truncate text-sm font-bold">{category}</span>
        <span className="shrink-0 text-sm font-extrabold tabular-nums">{usd(cents)}</span>
        <ChevronDown className={`h-4 w-4 shrink-0 text-[var(--sf-soft)] transition-transform ${open ? "" : "-rotate-90"}`} aria-hidden="true" />
      </button>
      {open ? (
        <ul className="mb-2 ml-3 flex flex-col border-l-2 border-[var(--sf-ink)]/10 pl-3">
          {top.map(([vendor, amount]) => (
            <li key={vendor}>
              <button type="button" onClick={() => onVendor(vendor)} className={rowCls}>
                <span className="min-w-0 flex-1 truncate text-sm font-semibold">{vendor}</span>
                <span className="shrink-0 text-sm font-bold tabular-nums">{usd(amount)}</span>
              </button>
            </li>
          ))}
          <li>
            <button
              type="button"
              onClick={() => view.open({ title: category, note: view.label, icon: CATEGORY_EMOJI[category], match: (e) => e.kind === "out" && e.category === category })}
              className={`${rowCls} text-sm font-extrabold text-[var(--sf-sage-deep)]`}
            >
              See all {plural(entries.length, "expense")}
              {vendors.length > top.length ? ` from ${vendors.length} vendors` : ""} →
            </button>
          </li>
        </ul>
      ) : null}
    </li>
  );
}
