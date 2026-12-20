"use client";

import { useState, useEffect } from "react";
import { gardenColors as colors } from "../../_garden/tokens";
import { MercuryDetailSidebar, MercuryStatusPill, type MercuryTransaction } from "../../components/MercuryDetailSidebar";
import { DataTable, type DataColumn } from "../../_garden/table";
import { EmptyState } from "@/app/parent/_garden/states";
import { Spinner } from "@/app/parent/_garden/ui";
import {
  cardStyle,
} from "../parts";


// ─── Mercury Tab ──────────────────────────────────────────────────────────────

export function MercuryTab() {
  const [transactions, setTransactions] = useState<MercuryTransaction[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [selected, setSelected] = useState<MercuryTransaction | null>(null);

  useEffect(() => {
    fetch("/api/mercury/transactions")
      .then((r) => r.json())
      .then((data) => {
        setTransactions(data.transactions ?? []);
        setLoading(false);
      })
      .catch(() => {
        setError("Failed to load Mercury transactions");
        setLoading(false);
      });
  }, []);

  const fmtDate = (d: string | null | undefined) => {
    if (!d) return "—";
    const dt = new Date(d);
    if (isNaN(dt.getTime())) return d;
    return dt.toLocaleDateString("en-US", {
      month: "short",
      day: "numeric",
      year: "numeric",
    });
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center py-24 text-[var(--sf-soft)]" role="status">
        <div className="flex flex-col items-center gap-3 text-center">
          <Spinner className="h-8 w-8 text-[var(--sf-sage)]" />
          <p className="text-sm font-semibold">Loading Mercury transactions…</p>
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div role="alert" className="rounded-[20px] bg-[var(--sf-coral)]/20 p-5 text-sm font-bold text-[var(--sf-coral-deep)]">
        {error}
      </div>
    );
  }

  const COUNTERPARTY_USER: Record<string, string> = {
    "Capital One - Checking ••4567": "Julius",
    "Wells Fargo - Checking ••0769": "Sage",
    "GOLDMAN SACHS BA; TRANSFER; Julius Cecilia": "Julius",
  };

  const resolveUser = (tx: MercuryTransaction, fallback: string) =>
    COUNTERPARTY_USER[tx.counterpartyName ?? ""] ??
    COUNTERPARTY_USER[tx.bankDescription ?? ""] ??
    fallback;

  const userTotals = transactions.reduce<Record<string, number>>((acc, tx) => {
    const user = resolveUser(tx, "Other");
    acc[user] = (acc[user] ?? 0) + tx.amount;
    return acc;
  }, {});

  const overallTotal = transactions.reduce((s, tx) => s + tx.amount, 0);

  const fmtCurrency = (v: number) =>
    `${v >= 0 ? "+" : ""}${new Intl.NumberFormat("en-US", { style: "currency", currency: "USD" }).format(v)}`;

  const amountOf = (tx: MercuryTransaction) =>
    `${tx.amount > 0 ? "+" : ""}${new Intl.NumberFormat("en-US", { style: "currency", currency: "USD" }).format(tx.amount)}`;
  const descOf = (tx: MercuryTransaction) => tx.counterpartyName ?? tx.merchantName ?? tx.bankDescription ?? "—";

  const columns: DataColumn<MercuryTransaction>[] = [
    { key: "date", label: "Date", width: "12%", render: (tx) => <span className="whitespace-nowrap text-[var(--sf-soft)]">{fmtDate(tx.postedAt ?? tx.createdAt)}</span> },
    { key: "counterparty", label: "Counterparty", render: (tx) => <span className="block truncate font-bold">{descOf(tx)}</span> },
    {
      key: "amount",
      label: "Amount",
      width: "13%",
      render: (tx) => (
        <span className={`font-extrabold tabular-nums ${tx.amount > 0 ? "text-[var(--sf-sage-deep)]" : "text-[var(--sf-coral-deep)]"}`}>{amountOf(tx)}</span>
      ),
    },
    { key: "type", label: "Type", width: "10%", render: (tx) => <span className="capitalize text-[var(--sf-soft)]">{tx.kind}</span> },
    { key: "status", label: "Status", width: "10%", render: (tx) => <MercuryStatusPill status={tx.status} /> },
    { key: "account", label: "Account", width: "18%", render: (tx) => <span className="block truncate text-[var(--sf-soft)]">{tx.accountName}</span> },
    { key: "user", label: "User", width: "9%", render: (tx) => <span className="text-[var(--sf-soft)]">{resolveUser(tx, "—")}</span> },
  ];

  return (
    <>
      {/* User Total Cards */}
      <div className="mb-6 grid grid-cols-2 gap-3 sm:grid-cols-[repeat(auto-fit,minmax(170px,1fr))] sm:gap-4">
        {Object.entries(userTotals).map(([user, total]) => (
          <div key={user} className="min-w-0" style={{ ...cardStyle, padding: "16px 18px" }}>
            <p
              className="text-xs font-medium uppercase tracking-wider"
              style={{ color: colors.textTertiary }}
            >
              {user}
            </p>
            <p
              className="sf-display mt-1 truncate text-xl tabular-nums"
              style={{ color: total >= 0 ? colors.success : colors.error }}
            >
              {fmtCurrency(total)}
            </p>
            <p className="text-xs mt-1" style={{ color: colors.textSecondary }}>
              {
                transactions.filter((tx) => {
                  const u = resolveUser(tx, "Other");
                  return u === user;
                }).length
              }{" "}
              transactions
            </p>
          </div>
        ))}
        <div className="min-w-0" style={{ ...cardStyle, padding: "16px 18px" }}>
          <p
            className="text-xs font-medium uppercase tracking-wider"
            style={{ color: colors.textTertiary }}
          >
            Total
          </p>
          <p
            className="sf-display mt-1 truncate text-xl tabular-nums"
            style={{ color: overallTotal >= 0 ? colors.success : colors.error }}
          >
            {fmtCurrency(overallTotal)}
          </p>
          <p className="text-xs mt-1" style={{ color: colors.textSecondary }}>
            {transactions.length} transactions
          </p>
        </div>
      </div>

      <section aria-labelledby="mercury-title" className="flex flex-col gap-3">
        <div className="px-1">
          <h2 id="mercury-title" className="sf-display text-lg" style={{ color: colors.textPrimary }}>
            Mercury Bank Transactions
          </h2>
          <p className="text-xs font-semibold" style={{ color: colors.textSecondary }}>
            {transactions.length} transactions
          </p>
        </div>
        {transactions.length === 0 ? (
          <EmptyState emoji="🏦" title="No transactions found" />
        ) : (
          <DataTable
            caption="Mercury Bank Transactions"
            columns={columns}
            rows={transactions}
            rowKey={(tx) => tx.id}
            rowLabel={(tx) => `Open ${descOf(tx)} · ${amountOf(tx)}`}
            onRowClick={(tx) => setSelected(tx)}
            activeKey={selected?.id ?? null}
            renderCard={(tx) => (
              <span className="flex min-w-0 flex-col gap-1.5">
                <span className="flex min-w-0 items-start justify-between gap-3">
                  <span className="min-w-0">
                    <span className="block truncate text-[15px] font-extrabold">{descOf(tx)}</span>
                    <span className="block truncate text-sm font-semibold text-[var(--sf-soft)]">
                      {tx.accountName} · {resolveUser(tx, "—")}
                    </span>
                  </span>
                  <span className={`shrink-0 text-[15px] font-extrabold tabular-nums ${tx.amount > 0 ? "text-[var(--sf-sage-deep)]" : "text-[var(--sf-coral-deep)]"}`}>
                    {amountOf(tx)}
                  </span>
                </span>
                <span className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs font-bold text-[var(--sf-soft)]">
                  <MercuryStatusPill status={tx.status} />
                  <span className="capitalize">{tx.kind}</span>
                  <span>{fmtDate(tx.postedAt ?? tx.createdAt)}</span>
                </span>
              </span>
            )}
          />
        )}
      </section>
      <MercuryDetailSidebar
        transaction={selected}
        onClose={() => setSelected(null)}
      />
    </>
  );
}
