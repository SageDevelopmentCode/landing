"use client";

import { Download } from "lucide-react";
import { statement, statementCsv, type StatementRow } from "@/app/lib/budget/money-v2/analyze";
import { longMonth, shortMonth } from "@/app/lib/budget/money-v2/period";
import { EmptyState } from "@/app/parent/_garden/states";
import { btnGhostSm } from "@/app/parent/_garden/ui";
import type { ViewProps } from "./viewParts";
import { percent, usdExact } from "./theme";

const LABEL_CLS: Record<StatementRow["level"], string> = {
  section: "pt-5 text-xs font-extrabold text-[var(--sf-soft)]",
  group: "font-extrabold",
  line: "pl-5 sm:pl-8 font-semibold text-[var(--sf-soft)]",
  result: "font-extrabold",
};

export function StatementView(v: ViewProps) {
  if (v.period.length === 0) return <EmptyState emoji="📄" title="Nothing to report" body={`There are no transactions in ${v.label}.`} />;

  const rows = statement(v.period, v.months);
  const showMonths = v.months.length > 1;

  const download = () => {
    const url = URL.createObjectURL(new Blob([statementCsv(rows, v.months.map(longMonth), v.label)], { type: "text/csv;charset=utf-8" }));
    const a = document.createElement("a");
    a.href = url;
    a.download = `sage-field-statement-${v.months[0]}${showMonths ? `-to-${v.months[v.months.length - 1]}` : ""}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <section aria-labelledby="v2-statement" className="rounded-[28px] bg-white p-5 shadow-[0_20px_50px_-30px_rgba(43,42,38,0.5)] ring-1 ring-[var(--sf-ink)]/[0.06] sm:p-6">
      <div className="mb-4 flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 id="v2-statement" className="sf-display text-[1.45rem] leading-tight">
            Statement
          </h2>
          <p className="text-sm font-semibold text-[var(--sf-soft)]">{v.label} · cash basis, for management use, not a tax filing</p>
        </div>
        <button type="button" className={btnGhostSm} onClick={download}>
          <Download className="h-4 w-4" aria-hidden="true" />
          Download CSV
        </button>
      </div>
      {v.missing.length > 0 ? (
        <p className="mb-4 rounded-2xl bg-[var(--sf-butter)]/60 px-4 py-3 text-sm font-bold">
          No expenses yet for {v.missing.map(longMonth).join(", ")}, so results that include {v.missing.length === 1 ? "it" : "them"} look better than they are.
        </p>
      ) : null}
      <div className="overflow-x-auto" tabIndex={0} role="region" aria-label="Statement table">
        <table className="w-full border-collapse text-[13px] sm:text-sm">
          <thead>
            <tr className="border-b-2 border-[var(--sf-ink)]/15 text-xs font-extrabold text-[var(--sf-soft)]">
              <th scope="col" className="sticky left-0 z-10 bg-white py-2 pr-3 text-left">
                <span className="sr-only">Line</span>
              </th>
              {showMonths
                ? v.months.map((m) => (
                    <th key={m} scope="col" className="whitespace-nowrap px-3 py-2 text-right">
                      {shortMonth(m)} ’{m.slice(2, 4)}
                    </th>
                  ))
                : null}
              <th scope="col" className="px-3 py-2 text-right">
                Total
              </th>
              <th scope="col" className="whitespace-nowrap py-2 pl-3 text-right">
                % of in
              </th>
            </tr>
          </thead>
          <tbody>
            {rows.map((r) => {
              const bg = r.level === "result" ? "bg-[var(--sf-cream)]" : "bg-white";
              const cell = `whitespace-nowrap px-2 py-2 text-right tabular-nums sm:px-3 ${r.level === "line" ? "font-semibold text-[var(--sf-soft)]" : "font-extrabold"}`;
              if (r.level === "section") {
                return (
                  <tr key={r.key}>
                    <th scope="colgroup" colSpan={(showMonths ? v.months.length : 0) + 3} className={`text-left ${LABEL_CLS.section} pb-1`}>
                      {r.label}
                    </th>
                  </tr>
                );
              }
              return (
                <tr key={r.key} className={`${bg} ${r.level === "result" ? "border-t-2 border-[var(--sf-ink)]/15" : ""}`}>
                  <th scope="row" className={`sticky left-0 z-10 max-w-[140px] py-2 pr-2 text-left sm:max-w-none sm:whitespace-nowrap sm:pr-3 ${bg} ${LABEL_CLS[r.level]} ${r.level === "line" ? "" : "pl-3"}`}>
                    {r.label}
                  </th>
                  {showMonths
                    ? r.values.map((value, i) => (
                        <td key={v.months[i]} className={cell}>
                          {value === 0 ? <span className="opacity-40">—</span> : usdExact(value)}
                        </td>
                      ))
                    : null}
                  <td className={cell}>{usdExact(r.total)}</td>
                  <td className={`${cell} !pr-0`}>{percent(r.total, v.summary.moneyIn)}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </section>
  );
}
