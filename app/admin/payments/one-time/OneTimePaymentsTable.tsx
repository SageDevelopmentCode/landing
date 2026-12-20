"use client";

import { DataTable, type DataColumn } from "../../_garden/table";
import { StatusPill } from "../../_garden/status";

export type OneTimePaymentRow = {
  id: string;
  created_at: string;
  payer_name: string | null;
  payer_email: string | null;
  payer_phone: string | null;
  child_name: string | null;
  child_age: string | number | null;
  memo: string | null;
  amount_cents: number;
  cover_fees: boolean | null;
  payment_status: string | null;
};

const dateOf = (p: OneTimePaymentRow) =>
  new Date(p.created_at).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" });
const amountOf = (p: OneTimePaymentRow) => `$${(p.amount_cents / 100).toFixed(2)}`;
const dash = <span className="text-[var(--sf-soft)]/70">—</span>;

function PaymentStatus({ status }: { status: string | null }) {
  const isCompleted = status === "completed";
  return (
    <StatusPill tint={isCompleted ? "mint" : "butter"} size="xs" className="whitespace-nowrap">
      {isCompleted ? "Completed" : "Pending"}
    </StatusPill>
  );
}

const columns: DataColumn<OneTimePaymentRow>[] = [
  {
    key: "date",
    label: "Date",
    width: "13%",
    render: (p) => <span className="whitespace-nowrap text-[13px] font-semibold text-[var(--sf-soft)]">{dateOf(p)}</span>,
  },
  {
    key: "payer",
    label: "Payer",
    render: (p) => (
      <span className="block min-w-0">
        <span className="block truncate font-extrabold">{p.payer_name}</span>
        <span className="block truncate text-xs font-semibold text-[var(--sf-soft)]">{p.payer_email}</span>
        {p.payer_phone && <span className="block truncate text-xs font-semibold text-[var(--sf-soft)]/80">{p.payer_phone}</span>}
      </span>
    ),
  },
  {
    key: "child",
    label: "Child",
    width: "16%",
    render: (p) =>
      p.child_name ? (
        <span className="block min-w-0">
          <span className="block truncate">{p.child_name}</span>
          {p.child_age && <span className="block text-xs font-semibold text-[var(--sf-soft)]">Age {p.child_age}</span>}
        </span>
      ) : (
        dash
      ),
  },
  {
    key: "memo",
    label: "Memo",
    width: "24%",
    render: (p) => (p.memo ? <span className="line-clamp-2 text-[13px] text-[var(--sf-soft)]">{p.memo}</span> : dash),
  },
  {
    key: "amount",
    label: "Amount",
    width: "11%",
    render: (p) => (
      <span className="block whitespace-nowrap">
        <span className="block font-extrabold tabular-nums">{amountOf(p)}</span>
        {p.cover_fees && <span className="block text-[11px] font-semibold text-[var(--sf-soft)]">fees covered</span>}
      </span>
    ),
  },
  { key: "status", label: "Status", width: "11%", render: (p) => <PaymentStatus status={p.payment_status} /> },
];

/** Read-only list of /pay submissions: a table on desktop, cards on phones. */
export function OneTimePaymentsTable({ payments }: { payments: OneTimePaymentRow[] }) {
  return (
    <DataTable
      caption="One-time payments"
      columns={columns}
      rows={payments}
      rowKey={(p) => p.id}
      rowLabel={(p) => `${p.payer_name ?? p.payer_email ?? "Payment"} · ${amountOf(p)}`}
      renderCard={(p) => (
        <span className="flex min-w-0 flex-col gap-1.5">
          <span className="flex min-w-0 items-start justify-between gap-3">
            <span className="min-w-0">
              <span className="block truncate text-[15px] font-extrabold">{p.payer_name}</span>
              <span className="block truncate text-sm font-semibold text-[var(--sf-soft)]">{p.payer_email}</span>
            </span>
            <span className="shrink-0 text-right">
              <span className="block text-[15px] font-extrabold tabular-nums">{amountOf(p)}</span>
              {p.cover_fees && <span className="block text-[11px] font-semibold text-[var(--sf-soft)]">fees covered</span>}
            </span>
          </span>
          <span className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs font-bold text-[var(--sf-soft)]">
            <PaymentStatus status={p.payment_status} />
            <span>{dateOf(p)}</span>
            {p.child_name && (
              <>
                <span aria-hidden="true">·</span>
                <span>
                  {p.child_name}
                  {p.child_age ? ` (Age ${p.child_age})` : ""}
                </span>
              </>
            )}
          </span>
          {p.memo && <span className="line-clamp-2 text-xs font-semibold text-[var(--sf-soft)]">{p.memo}</span>}
        </span>
      )}
    />
  );
}
