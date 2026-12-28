"use client";

import { ArrowLeftRight, BarChart3, ListTree, TrendingUp } from "lucide-react";
import { bridge, changes, isSpend, typicalMonthlyCost, type BridgeStep, type Summary } from "@/app/lib/budget/money-v2/analyze";
import { costGroup } from "@/app/lib/budget/money-v2/chart-of-accounts";
import { longMonth } from "@/app/lib/budget/money-v2/period";
import { Panel, PanelEmpty, Rise } from "../../_garden/kit";
import { Bridge } from "./charts/Bridge";
import { TimeChart } from "./charts/TimeChart";
import { Delta, Tile, iconTint, monthPoints, type ViewProps } from "./viewParts";
import { IN_COLOR, OUT_COLOR, RESULT_COLOR, percent, plural, usd } from "./theme";
import type { BankCash } from "./useBankCash";

export function OverviewView({ cash, ...v }: ViewProps & { cash: BankCash }) {
  const { summary: s, previous: p } = v;
  const costs = p?.costsReady ? p : null;
  const typical = typicalMonthlyCost(v.rows, v.currentMonth);
  // With no expenses at all, a cost of $0 and a perfect result would both be untrue.
  const noCosts = v.missing.length === v.months.length;
  const moved = p?.costsReady ? changes(v.period, p.entries) : [];
  const openSpend = () => v.open({ title: "Operating costs", note: v.label, icon: "🏫", match: (e) => isSpend(e) && costGroup(e.group).section === "operating" });

  const openStep = (step: BridgeStep) =>
    v.open({
      title: step.label,
      note: v.label,
      icon: step.kind === "in" ? "💚" : costGroup(step.id as Parameters<typeof costGroup>[0]).emoji,
      match: (e) => (step.kind === "in" ? e.kind === "in" : e.kind === "out" && e.group === step.id),
    });

  // Each month's running total since the books began, so the line reads as cash built up over time.
  // It stops before months still waiting for their expenses, which would look like a jump in cash.
  const lastReady = v.rows.findLastIndex((r) => !r.expensesMissing);
  const ready = v.rows.slice(0, lastReady + 1);
  const waiting = v.rows.slice(lastReady + 1).map((r) => longMonth(r.month));
  const running = ready.map((_, i) => ready.slice(0, i + 1).reduce((sum, r) => sum + r.net, 0));

  return (
    <div className="flex flex-col gap-6">
      <p className="sf-display max-w-4xl text-2xl leading-snug sm:text-[1.9rem]">{headline(s, v.label, v.months.length, v.missing)}</p>

      <div className="grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-6">
        <Tile label="Money in" value={usd(s.moneyIn)} onSelect={() => v.open({ title: "Money in", note: v.label, icon: "💚", match: (e) => e.kind === "in" })}>
          {p ? <Delta now={s.moneyIn} before={p.summary.moneyIn} better="up" versus={p.label} /> : "Payments received"}
        </Tile>
        <Tile label="Operating costs" value={noCosts ? "—" : usd(s.operating)} onSelect={noCosts ? undefined : openSpend}>
          {noCosts ? "No expenses imported yet" : costs ? <Delta now={s.operating} before={costs.summary.operating} better="down" versus={costs.label} /> : "What it costs to run the school"}
        </Tile>
        <Tile label="Operating result" value={noCosts ? "—" : usd(s.operatingResult)}>
          {noCosts ? "Waiting for expenses" : s.moneyIn > 0 ? `${percent(s.operatingResult, s.moneyIn)} of money in` : "No money in"}
        </Tile>
        <Tile label="Net cash change" value={noCosts ? "—" : usd(s.net)}>
          {noCosts ? "Waiting for expenses" : s.aside > 0 ? `After everything. ${usd(s.aside)} moved to savings.` : "After property and owner pay"}
        </Tile>
        <Tile label="Cash in bank today" dark value={cash.status === "ready" ? usd(cash.cents) : cash.status === "loading" ? "…" : "—"}>
          {cash.status === "error" ? (
            <button type="button" onClick={cash.retry} className="min-h-9 underline underline-offset-4 cursor-pointer">
              Couldn’t load. Try again
            </button>
          ) : cash.status === "ready" && cash.owedCents > 0 ? (
            `${usd(cash.owedCents)} owed on cards`
          ) : (
            "Mercury, all accounts"
          )}
        </Tile>
        <Tile label="Runway" value={cash.status === "ready" && typical ? `${(cash.cents / typical).toFixed(1)} mo` : "—"}>
          {typical ? `If no money came in, at ${usd(typical)} a month` : "Needs a finished month"}
        </Tile>
      </div>

      <div className="grid grid-cols-1 gap-6 xl:grid-cols-[minmax(0,1.25fr)_minmax(0,1fr)]">
        <Panel id="v2-bridge" title="Where the money went" icon={<ListTree className="h-5 w-5" />}>
          {noCosts ? (
            <PanelEmpty emoji="📥">Expenses for {v.label} haven’t been imported yet.</PanelEmpty>
          ) : (
            <Bridge steps={bridge(s)} onSelect={openStep} />
          )}
        </Panel>
        <Panel id="v2-changes" title="What changed" icon={<ArrowLeftRight className="h-5 w-5" />} tint={iconTint.butter} note={p ? `vs ${p.label}` : undefined}>
          {!p ? (
            <PanelEmpty>Turn on Compare, or pick a period with an earlier one to compare.</PanelEmpty>
          ) : !p.costsReady ? (
            <PanelEmpty emoji="📥">Expenses are missing for part of this comparison, so it would mislead.</PanelEmpty>
          ) : moved.length === 0 ? (
            <PanelEmpty>Nothing changed.</PanelEmpty>
          ) : (
            <ul className="flex flex-col gap-1">
              {moved.map((c) => (
                <li key={c.key}>
                  <button
                    type="button"
                    onClick={() =>
                      v.open({ title: c.label, note: v.label, match: (e) => (c.kind === "in" ? e.kind === "in" && e.typeLabel === c.label : e.kind === "out" && e.category === c.label) })
                    }
                    className="flex min-h-12 w-full items-center justify-between gap-3 rounded-xl px-2 py-2 text-left transition hover:bg-[var(--sf-cream)] focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-[var(--sf-sky)] cursor-pointer"
                  >
                    <span className="min-w-0">
                      <span className="block truncate text-sm font-extrabold">{c.label}</span>
                      <span className="block text-xs font-semibold text-[var(--sf-soft)]">
                        {c.kind === "in" ? "Money in" : "Money out"}: {usd(c.before)} → {usd(c.now)}
                      </span>
                    </span>
                    <span className={`shrink-0 text-sm font-extrabold tabular-nums ${c.diff > 0 === (c.kind === "in") ? "text-[var(--sf-sage-deep)]" : "text-[#b4493e]"}`}>
                      {c.diff > 0 ? "+" : "−"}
                      {usd(Math.abs(c.diff))}
                    </span>
                  </button>
                </li>
              ))}
            </ul>
          )}
        </Panel>
      </div>

      <Rise>
        <div className="grid grid-cols-1 gap-6 xl:grid-cols-2">
          <Panel id="v2-months" title="In and out by month" icon={<BarChart3 className="h-5 w-5" />} tint={iconTint.sky}>
            <TimeChart
              label="Money in and out by month"
              mode="grouped"
              series={[
                { id: "in", label: "Money in", color: IN_COLOR },
                { id: "out", label: "Money out", color: OUT_COLOR },
              ]}
              points={monthPoints(v.rows, v.months, (r) => ({ in: r.moneyIn, out: r.spent }))}
              onSelect={v.onPickMonth}
            />
          </Panel>
          <Panel id="v2-running" title="Running net" icon={<TrendingUp className="h-5 w-5" />} tint={iconTint.lav}>
            <TimeChart
              label={`Money in minus money out, added up since ${v.rows[0] ? longMonth(v.rows[0].month) : "the start"}`}
              mode="line"
              series={[{ id: "net", label: "Running net", color: RESULT_COLOR }]}
              points={monthPoints(ready, v.months, () => ({})).map((pt, i) => ({ ...pt, values: { net: running[i] } }))}
              onSelect={v.onPickMonth}
            />
            <p className="mt-2 text-xs font-semibold text-[var(--sf-soft)]">
              Everything in minus everything out since {v.rows[0] ? longMonth(v.rows[0].month) : "the start"}. This isn’t the bank balance: it leaves out anything not recorded here.
              {waiting.length > 0 ? ` ${waiting.join(" and ")} will join once ${waiting.length === 1 ? "its" : "their"} expenses are in.` : ""}
            </p>
          </Panel>
        </div>
      </Rise>
    </div>
  );
}

/** The period in one or two plain sentences. */
function headline(s: Summary, label: string, monthCount: number, missing: string[]): string {
  const when = monthCount === 1 ? `In ${label.replace(/ \d{4}$/, "")}` : `Over ${label}`;
  if (missing.length === monthCount) {
    return `${when} you brought in ${usd(s.moneyIn)}. Expenses for ${monthCount === 1 ? "this month" : "these months"} haven’t been imported yet, so there’s no result to show.`;
  }
  const result =
    s.operatingResult >= 0 ? `leaving ${usd(s.operatingResult)}` : `which is ${usd(-s.operatingResult)} more than came in`;
  const parts = [`${when} you brought in ${usd(s.moneyIn)} and spent ${usd(s.operating)} running the school, ${result}.`];
  const extra = [
    s.property > 0 ? `${usd(s.property)} went to equipment and property` : null,
    s.owner > 0 ? `${usd(s.owner)} to owner pay` : null,
  ].filter(Boolean);
  if (extra.length > 0) parts.push(`Another ${extra.join(" and ")}.`);
  if (missing.length > 0) parts.push(`${plural(missing.length, "month")} in this period ${missing.length === 1 ? "has" : "have"} no expenses yet.`);
  return parts.join(" ");
}
