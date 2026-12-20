"use client";

import { useState, useMemo, type ReactNode } from "react";
import { ExternalLink, CheckCircle2, Circle, Send } from "lucide-react";
import {
  TransactionDetailSidebar,
  formatCents,
  formatPaymentType,
  stripeUrl,
} from "../components/TransactionDetailSidebar";
import { AdminPageHeader } from "../_garden/AdminPage";
import { DataTable, type DataColumn } from "../_garden/table";
import { ToggleSwitch } from "../_garden/filters";
import { MasterColumn, MasterDetail } from "../_garden/masterDetail";
import { StatusPill, TRANSACTION_STATUS_TINT, tintFor } from "../_garden/status";
import { PersonAvatar } from "../_garden/avatar";
import { useNotify } from "../_garden/feedback";
import { PillTabs } from "@/app/parent/_garden/tabs";
import { EmptyState } from "@/app/parent/_garden/states";
import { Spinner } from "@/app/parent/_garden/ui";

type StripeTransaction = {
  id: string;
  stripe_session_id: string | null;
  stripe_payment_intent_id: string | null;
  payment_type: string;
  status: string;
  amount_cents: number;
  intended_amount_cents: number | null;
  currency: string;
  cover_fees: boolean | null;
  payer_name: string | null;
  payer_email: string | null;
  description: string | null;
  student_id: string | null;
  application_id: string | null;
  parent_id: string | null;
  metadata: Record<string, unknown> | null;
  created_at: string;
  updated_at: string | null;
  is_deleted: boolean;
  exclude_from_revenue: boolean;
};

type PendingPaymentRequest = {
  id: string;
  parent_id: string;
  student_id: string | null;
  program: string;
  payment_type: string;
  week: string | null;
  month: string | null;
  label: string;
  amount_cents: number | null;
  created_at: string;
};

type EnrolledChild = {
  studentId: string;
  name: string;
  program: string;
  applicationId: string;
  dropInProgram: string | null;
};

type PaidHomeschoolEntry = {
  weeks: number[];
  tier: string;
  days: string[];
  weekDays: Record<number, string[]>;
  amountCents: number;
  createdAt: string;
};

type PaidHomeschoolByStudent = Record<string, {
  summer: PaidHomeschoolEntry[];
  schoolYear: PaidHomeschoolEntry[];
}>;

interface TransactionsClientProps {
  transactions: StripeTransaction[];
  studentMap: Record<string, string>;
  parentNameMap: Record<string, string>;
  pendingRequests: PendingPaymentRequest[];
  enrolledChildrenMap: Record<string, EnrolledChild[]>;
  paidHomeschoolByStudent: PaidHomeschoolByStudent;
}

type ChildGroup = {
  key: string;
  name: string;
  txs: StripeTransaction[];
};

// --- Checklist data structures ---

type ChecklistItem = {
  id: string;
  label: string;
  payment_type: string;
  week?: string;
  month?: string;
};

const SUMMER_ITEMS: ChecklistItem[] = [
  { id: "reg", label: "Registration Fee", payment_type: "registration_fee" },
  ...Array.from({ length: 12 }, (_, i) => ({
    id: `week_${i + 1}`,
    label: `Week ${i + 1}`,
    payment_type: "summer_tuition",
    week: String(i + 1),
  })),
];

const SCHOOL_YEAR_ITEMS: ChecklistItem[] = [
  {
    id: "reg",
    label: "Registration Fee ($500)",
    payment_type: "registration_fee",
  },
  { id: "supply", label: "Supply Fee ($300)", payment_type: "supply_fee" },
  ...[
    "august",
    "september",
    "october",
    "november",
    "december",
    "january",
    "february",
    "march",
    "april",
    "may",
  ].map((m) => ({
    id: m,
    label: m.charAt(0).toUpperCase() + m.slice(1),
    payment_type: "tuition",
    month: m,
  })),
];

const INCLUDED_PAYMENT_TYPES = new Set([
  "summer_tuition",
  "registration_fee",
  "supply_fee",
  "tuition",
  "homeschool_dropin",
]);

function formatDate(iso: string): string {
  return new Date(iso).toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
  });
}

function flattenWeekDays(entries: PaidHomeschoolEntry[]): Record<number, string[]> {
  const result: Record<number, string[]> = {};
  for (const entry of entries) {
    for (const [wk, days] of Object.entries(entry.weekDays)) {
      const w = Number(wk);
      result[w] = [...new Set([...(result[w] ?? []), ...days])];
    }
  }
  return result;
}

function latestDateByWeek(entries: PaidHomeschoolEntry[]): Record<number, string> {
  const result: Record<number, string> = {};
  for (const entry of entries) {
    for (const wk of Object.keys(entry.weekDays)) {
      const w = Number(wk);
      if (!result[w] || entry.createdAt > result[w]) {
        result[w] = entry.createdAt;
      }
    }
  }
  return result;
}

function parseMeta(tx: StripeTransaction): Record<string, unknown> {
  if (!tx.metadata) return {};
  if (typeof tx.metadata === "string") {
    try { return JSON.parse(tx.metadata); } catch { return {}; }
  }
  return tx.metadata as Record<string, unknown>;
}

function isTxMatch(
  tx: StripeTransaction,
  item: ChecklistItem,
  program: "summer_26" | "school_year_26_27",
  enrolledChild?: EnrolledChild,
): boolean {
  if (tx.payment_type !== item.payment_type) return false;
  const meta = parseMeta(tx);

  // Summer tuition: weeks stored as comma-separated "weeks" + plan_type in metadata
  if (item.payment_type === "summer_tuition" && item.week) {
    const planType = meta.plan_type as string | undefined;
    if (planType === "full") return true;
    const weeksStr = (meta.weeks as string | undefined) ?? "";
    const weekNums = weeksStr.split(",").map(Number).filter(Boolean);
    return weekNums.includes(Number(item.week));
  }

  const prog = meta.program as string | undefined;
  // Combined registration_fee: no program in metadata, use application_ids to verify
  // the transaction covers an application for this child's program
  if (!prog && item.payment_type === "registration_fee") {
    if (!enrolledChild) return true; // no context, assume match
    const appIds = ((meta.application_ids as string | undefined) ?? "")
      .split(",")
      .map((s) => s.trim())
      .filter(Boolean);
    if (appIds.length === 0) return true; // old tx format, assume match
    return appIds.includes(enrolledChild.applicationId);
  }
  // Registration fee with explicit homeschool_drop_in program: resolve via application_ids
  if (prog === "homeschool_drop_in" && item.payment_type === "registration_fee") {
    if (!enrolledChild) return true;
    const appIds = ((meta.application_ids as string | undefined) ?? "")
      .split(",")
      .map((s) => s.trim())
      .filter(Boolean);
    if (appIds.length === 0) return true;
    return appIds.includes(enrolledChild.applicationId);
  }
  if (prog !== program && prog !== "both") return false;
  if (item.week && (meta.week as string | undefined) !== item.week) return false;
  if (item.month && (meta.month as string | undefined) !== item.month) return false;
  return true;
}

// --- Sub-components ---

function TxStatusPill({ status }: { status: string }) {
  return (
    <StatusPill tint={tintFor(TRANSACTION_STATUS_TINT, status, "butter")} size="xs" className="whitespace-nowrap">
      {status}
    </StatusPill>
  );
}

/** POST a pending payment request; returns a `{ success, error }` result for the toast. */
async function postPaymentRequest(body: Record<string, unknown>): Promise<{ success: boolean; error?: string }> {
  try {
    const res = await fetch("/api/admin/pending-payment-requests", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    });
    if (res.ok) return { success: true };
    const json = await res.json().catch(() => ({}));
    return { success: false, error: (json as { error?: string }).error ?? "Something went wrong." };
  } catch {
    return { success: false, error: "Network error. Please try again." };
  }
}

function ChecklistCard({ title, subtitle, paid, total, children }: { title: string; subtitle: string; paid?: number; total?: number; children: ReactNode }) {
  return (
    <section className="min-w-0 overflow-hidden rounded-[24px] bg-white ring-1 ring-[var(--sf-ink)]/[0.08]">
      <header className="border-b border-[var(--sf-ink)]/[0.06] bg-[var(--sf-cream)] px-4 py-3">
        <h3 className="font-extrabold text-[var(--sf-ink)]">{title}</h3>
        <p className="mt-0.5 text-xs font-bold text-[var(--sf-soft)]">{subtitle}</p>
        {paid != null && total ? (
          <div
            role="progressbar"
            aria-label={`${title} paid`}
            aria-valuemin={0}
            aria-valuemax={total}
            aria-valuenow={paid}
            className="mt-2 h-1.5 overflow-hidden rounded-full bg-[var(--sf-ink)]/10"
          >
            <div className="h-full rounded-full bg-[var(--sf-sage)]" style={{ width: `${Math.round((paid / total) * 100)}%` }} />
          </div>
        ) : null}
      </header>
      <ul className="divide-y divide-[var(--sf-ink)]/[0.06]">{children}</ul>
    </section>
  );
}

function ChecklistRow({
  label,
  isPaid,
  isSent,
  dateStr,
  onOpen,
  action,
}: {
  label: string;
  isPaid: boolean;
  isSent?: boolean;
  dateStr: string | null;
  onOpen?: () => void;
  action?: ReactNode;
}) {
  const icon = isPaid ? (
    <CheckCircle2 className="h-4 w-4 shrink-0 text-[var(--sf-sage-deep)]" aria-hidden="true" />
  ) : isSent ? (
    <span className="h-4 w-4 shrink-0 rounded-full bg-[#e08a5a]" aria-hidden="true" />
  ) : (
    <Circle className="h-4 w-4 shrink-0 text-[var(--sf-ink)]/25" aria-hidden="true" />
  );
  const content = (
    <>
      {icon}
      <span className={`min-w-0 flex-1 text-sm ${isPaid ? "font-extrabold text-[var(--sf-sage-deep)]" : "font-semibold text-[var(--sf-soft)]"}`}>
        {label}
        <span className="sr-only">{isPaid ? " · paid" : isSent ? " · request sent" : " · not paid"}</span>
      </span>
      {isPaid && dateStr && (
        <span className="shrink-0 rounded-full bg-[var(--sf-mint)] px-2 py-0.5 text-xs font-bold text-[var(--sf-sage-deep)]">{dateStr}</span>
      )}
    </>
  );
  const tone = isPaid ? "bg-[var(--sf-mint)]/25" : isSent ? "bg-[var(--sf-peach)]/30" : "";
  if (isPaid && onOpen) {
    return (
      <li className={tone}>
        <button
          type="button"
          onClick={onOpen}
          className="flex min-h-11 w-full items-center gap-3 px-4 py-2.5 text-left transition-colors hover:bg-[var(--sf-mint)]/60 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-inset focus-visible:ring-[var(--sf-sky)] cursor-pointer"
        >
          {content}
        </button>
      </li>
    );
  }
  return (
    <li className={`flex min-h-11 items-center gap-3 px-4 py-2 ${tone}`}>
      {content}
      {action}
    </li>
  );
}

function SendToParentButton({ isSent, isLoading, onClick }: { isSent: boolean; isLoading: boolean; onClick: () => void }) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={isSent || isLoading}
      aria-busy={isLoading || undefined}
      className={`inline-flex min-h-9 shrink-0 items-center gap-1.5 rounded-full px-3 text-xs font-extrabold transition focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-[var(--sf-sky)] disabled:cursor-default ${
        isSent
          ? "bg-[var(--sf-peach)] text-[#a2552e]"
          : "bg-white text-[var(--sf-ink)] ring-2 ring-[var(--sf-ink)]/10 hover:ring-[var(--sf-ink)]/25 cursor-pointer disabled:opacity-60"
      }`}
    >
      {isSent ? (
        <>
          <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
          Sent
        </>
      ) : (
        <>
          {isLoading ? <Spinner className="h-3.5 w-3.5" /> : <Send className="h-3.5 w-3.5" aria-hidden="true" />}
          {isLoading ? "Sending…" : "Send to Parent"}
        </>
      )}
    </button>
  );
}

function ProgramChecklist({
  title,
  items,
  txs,
  program,
  onSelectTx,
  parentId,
  parentName,
  studentId,
  pendingRequests,
  enrolledChild,
}: {
  title: string;
  items: ChecklistItem[];
  txs: StripeTransaction[];
  program: "summer_26" | "school_year_26_27";
  onSelectTx: (tx: StripeTransaction) => void;
  parentId: string | null;
  parentName: string;
  studentId: string | null;
  pendingRequests: PendingPaymentRequest[];
  enrolledChild?: EnrolledChild;
}) {
  const [sentItems, setSentItems] = useState<Set<string>>(() =>
    new Set(
      items
        .filter((item) =>
          pendingRequests.some(
            (r) =>
              r.program === program &&
              r.payment_type === item.payment_type &&
              (item.week != null ? (r.week === item.week || r.week == null) : r.week == null) &&
              (item.month != null ? (r.month === item.month || r.month == null) : r.month == null)
          )
        )
        .map((item) => item.id)
    )
  );
  const [loadingItems, setLoadingItems] = useState<Set<string>>(new Set());
  const notify = useNotify();

  const resolved = items.map((item) => ({
    item,
    match: txs.find((tx) => isTxMatch(tx, item, program, enrolledChild)) ?? null,
  }));

  const paidCount = resolved.filter((r) => r.match !== null).length;
  const total = items.length;

  async function handleSendToParent(item: ChecklistItem) {
    if (!parentId || sentItems.has(item.id) || loadingItems.has(item.id)) return;

    setLoadingItems((prev) => new Set(prev).add(item.id));
    try {
      const result = await postPaymentRequest({
        parent_id: parentId,
        student_id: studentId,
        program,
        payment_type: item.payment_type,
        week: item.week ?? null,
        month: item.month ?? null,
        label: item.label,
      });
      notify(result, {
        success: `Payment request sent · ${item.label}`,
        successMessage: parentName,
        error: `Couldn't send payment request · ${item.label}`,
        retry: () => void handleSendToParent(item),
      });
      if (result.success) {
        setSentItems((prev) => new Set(prev).add(item.id));
      }
    } finally {
      setLoadingItems((prev) => {
        const next = new Set(prev);
        next.delete(item.id);
        return next;
      });
    }
  }

  return (
    <ChecklistCard title={title} subtitle={`${paidCount} / ${total} paid`} paid={paidCount} total={total}>
      {resolved.map(({ item, match }) => {
        const isPaid = match !== null;
        const isSent = sentItems.has(item.id);
        const isLoading = loadingItems.has(item.id);
        return (
          <ChecklistRow
            key={item.id}
            label={item.label}
            isPaid={isPaid}
            isSent={isSent}
            dateStr={isPaid ? formatDate(match!.created_at) : null}
            onOpen={isPaid ? () => onSelectTx(match!) : undefined}
            action={
              !isPaid && parentId && item.payment_type !== "summer_tuition" ? (
                <SendToParentButton isSent={isSent} isLoading={isLoading} onClick={() => void handleSendToParent(item)} />
              ) : null
            }
          />
        );
      })}
    </ChecklistCard>
  );
}

function HomeschoolChecklist({
  txs,
  paidData,
  enrolledChild,
  onSelectTx,
  parentId,
  parentName,
  studentId,
  pendingRequests,
}: {
  txs: StripeTransaction[];
  paidData: PaidHomeschoolByStudent[string] | undefined;
  enrolledChild: EnrolledChild | undefined;
  onSelectTx: (tx: StripeTransaction) => void;
  parentId: string | null;
  parentName: string;
  studentId: string | null;
  pendingRequests: PendingPaymentRequest[];
}) {
  const REG_ITEM: ChecklistItem = {
    id: "reg",
    label: "Registration Fee",
    payment_type: "registration_fee",
  };

  const regMatch =
    txs.find((tx) => isTxMatch(tx, REG_ITEM, "summer_26", enrolledChild)) ??
    null;

  const [regSent, setRegSent] = useState(() =>
    pendingRequests.some((r) => r.payment_type === "registration_fee")
  );
  const [regLoading, setRegLoading] = useState(false);
  const notify = useNotify();

  async function handleSendReg() {
    if (!parentId || regSent || regLoading) return;
    setRegLoading(true);
    try {
      const result = await postPaymentRequest({
        parent_id: parentId,
        student_id: studentId,
        program: "homeschool_drop_in",
        payment_type: "registration_fee",
        week: null,
        month: null,
        label: "Registration Fee",
      });
      notify(result, {
        success: "Payment request sent · Registration Fee",
        successMessage: parentName,
        error: "Couldn't send payment request · Registration Fee",
        retry: () => void handleSendReg(),
      });
      if (result.success) setRegSent(true);
    } finally {
      setRegLoading(false);
    }
  }

  const dropInProgram = enrolledChild?.dropInProgram ?? null;
  const showSummer = dropInProgram === "summer_26" || dropInProgram === "both";
  const showSchoolYear =
    dropInProgram === "school_year_26_27" || dropInProgram === "both";

  const summerWeekDays = flattenWeekDays(paidData?.summer ?? []);
  const summerDateByWeek = latestDateByWeek(paidData?.summer ?? []);
  const schoolYearWeekDays = flattenWeekDays(paidData?.schoolYear ?? []);
  const schoolYearDateByWeek = latestDateByWeek(paidData?.schoolYear ?? []);

  const summerPaidWeeks = Object.keys(summerWeekDays).length;
  const schoolYearPaidWeeks = Object.keys(schoolYearWeekDays).length;

  const subtitle =
    dropInProgram === "both"
      ? `${summerPaidWeeks} / 12 summer weeks · ${schoolYearPaidWeeks} school year weeks`
      : showSummer
      ? `${summerPaidWeeks} / 12 weeks paid`
      : `${schoolYearPaidWeeks} weeks paid`;

  const dayLabelOf = (days: string[]) => days.map((d) => d.charAt(0).toUpperCase() + d.slice(1)).join(", ");
  const groupLabel = (text: string) => (
    <li className="bg-[var(--sf-cream)]/60 px-4 py-2 text-xs font-extrabold uppercase tracking-wide text-[var(--sf-soft)]">{text}</li>
  );

  return (
    <ChecklistCard title="Homeschool Drop-In" subtitle={subtitle}>
      <ChecklistRow
        label="Registration Fee"
        isPaid={!!regMatch}
        isSent={regSent}
        dateStr={regMatch ? formatDate(regMatch.created_at) : null}
        onOpen={regMatch ? () => onSelectTx(regMatch) : undefined}
        action={
          !regMatch && parentId ? (
            <SendToParentButton isSent={regSent} isLoading={regLoading} onClick={() => void handleSendReg()} />
          ) : null
        }
      />

      {showSummer && (
        <>
          {groupLabel("Summer 2026")}
          {Array.from({ length: 12 }, (_, i) => i + 1).map((wk) => {
            const days = summerWeekDays[wk] ?? [];
            const isPaid = days.length > 0;
            const dayLabel = dayLabelOf(days);
            return (
              <ChecklistRow
                key={`summer-wk-${wk}`}
                label={`Week ${wk}${isPaid && dayLabel ? `: ${dayLabel}` : ""}`}
                isPaid={isPaid}
                dateStr={isPaid && summerDateByWeek[wk] ? formatDate(summerDateByWeek[wk]) : null}
              />
            );
          })}
        </>
      )}

      {showSchoolYear && (
        <>
          {groupLabel("School Year 2026–2027")}
          {schoolYearPaidWeeks === 0 ? (
            <li className="px-4 py-3 text-xs font-semibold text-[var(--sf-soft)]">No weeks paid yet</li>
          ) : (
            Object.keys(schoolYearWeekDays)
              .map(Number)
              .sort((a, b) => a - b)
              .map((wk) => {
                const dayLabel = dayLabelOf(schoolYearWeekDays[wk] ?? []);
                return (
                  <ChecklistRow
                    key={`sy-wk-${wk}`}
                    label={`Week ${wk}${dayLabel ? `: ${dayLabel}` : ""}`}
                    isPaid={true}
                    dateStr={schoolYearDateByWeek[wk] ? formatDate(schoolYearDateByWeek[wk]) : null}
                  />
                );
              })
          )}
        </>
      )}
    </ChecklistCard>
  );
}

const placeholderCls =
  "flex min-h-[200px] items-center justify-center rounded-[24px] border-2 border-dashed border-[var(--sf-ink)]/10 px-6 py-12 text-center text-sm font-bold text-[var(--sf-soft)]";

// --- Main component ---

export function TransactionsClient({
  transactions,
  studentMap,
  parentNameMap,
  pendingRequests,
  enrolledChildrenMap,
  paidHomeschoolByStudent,
}: TransactionsClientProps) {
  const [showAllTransactions, setShowAllTransactions] = useState(false);
  const [selectedTransaction, setSelectedTransaction] =
    useState<StripeTransaction | null>(null);
  const [localTransactions, setLocalTransactions] = useState(transactions);
  const [selectedParentKey, setSelectedParentKey] = useState<string | null>(
    null,
  );
  const [selectedChildKey, setSelectedChildKey] = useState<string | null>(null);

  const handleDeleted = (id: string) => {
    setLocalTransactions((prev) => prev.filter((tx) => tx.id !== id));
  };

  const parentGroups = useMemo(() => {
    const map = new Map<
      string,
      {
        key: string;
        name: string | null;
        email: string | null;
        txs: StripeTransaction[];
      }
    >();
    for (const tx of localTransactions) {
      const meta = parseMeta(tx);
      if (!meta.program && !INCLUDED_PAYMENT_TYPES.has(tx.payment_type)) continue;
      const key = tx.parent_id ?? tx.payer_email ?? "unknown";
      if (!map.has(key)) {
        const resolvedName = tx.parent_id
          ? (parentNameMap[tx.parent_id] ?? tx.payer_name ?? tx.payer_email ?? "Unknown")
          : (tx.payer_name ?? tx.payer_email ?? "Unknown");
        map.set(key, {
          key,
          name: resolvedName,
          email: tx.payer_email,
          txs: [],
        });
      }
      map.get(key)!.txs.push(tx);
    }
    return Array.from(map.values()).sort((a, b) =>
      (a.name ?? "").localeCompare(b.name ?? ""),
    );
  }, [localTransactions, parentNameMap]);

  const selectedGroup = selectedParentKey
    ? (parentGroups.find((g) => g.key === selectedParentKey) ?? null)
    : null;

  const parentBillingTransactions = useMemo(() => {
    if (!selectedParentKey) return []
    return localTransactions
      .filter(tx =>
        tx.parent_id === selectedParentKey ||
        (selectedGroup?.email && tx.payer_email === selectedGroup.email && !tx.parent_id)
      )
      .sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime())
  }, [localTransactions, selectedParentKey, selectedGroup])

  const childGroups = useMemo((): ChildGroup[] => {
    if (!selectedGroup) return [];
    const map = new Map<string, ChildGroup>();
    for (const tx of selectedGroup.txs) {
      const key = tx.student_id ?? "unknown";
      if (!map.has(key)) {
        const name = tx.student_id
          ? (studentMap[tx.student_id] ?? tx.student_id.slice(0, 8))
          : "Unknown";
        map.set(key, { key, name, txs: [] });
      }
      map.get(key)!.txs.push(tx);
    }
    // If all txs have no student_id (e.g. combined registration_fee), fall back
    // to enrolled children from applications so we get proper per-child tabs
    if (map.size === 1 && map.has("unknown")) {
      const enrolled = enrolledChildrenMap[selectedGroup.key] ?? [];
      if (enrolled.length > 0) {
        const unknownTxs = map.get("unknown")!.txs;
        map.clear();
        for (const child of enrolled) {
          map.set(child.studentId, { key: child.studentId, name: child.name, txs: unknownTxs });
        }
      }
    }
    return Array.from(map.values());
  }, [selectedGroup, studentMap, enrolledChildrenMap]);

  const effectiveChildKey = selectedChildKey ?? childGroups[0]?.key ?? null;
  const selectedChildGroup =
    childGroups.find((c) => c.key === effectiveChildKey) ?? null;

  // Determine which programs the selected child has — fall back to enrolled
  // application program when transactions have no program metadata (combined payment)
  const enrolledProgram = effectiveChildKey
    ? (enrolledChildrenMap[selectedGroup?.key ?? ""] ?? []).find(
        (c) => c.studentId === effectiveChildKey
      )?.program ?? null
    : null;

  const hasHomeschool = enrolledProgram === "homeschool_drop_in";

  const hasSummer =
    !hasHomeschool &&
    ((selectedChildGroup?.txs.some((tx) => {
      if (tx.payment_type === "summer_tuition") return true;
      const prog = parseMeta(tx).program as string | undefined;
      return prog === "summer_26" || prog === "both";
    }) ?? false) ||
    enrolledProgram === "summer_26" ||
    enrolledProgram === "both");

  const hasSchoolYear =
    !hasHomeschool &&
    ((selectedChildGroup?.txs.some((tx) => {
      const prog = parseMeta(tx).program as string | undefined;
      return prog === "school_year_26_27" || prog === "both";
    }) ?? false) ||
    enrolledProgram === "school_year_26_27" ||
    enrolledProgram === "both");

  const selectedName = selectedGroup ? (selectedGroup.name ?? selectedGroup.email ?? "Unknown") : "";
  const childStudentId = effectiveChildKey !== "unknown" ? effectiveChildKey : null;
  const childPending = pendingRequests.filter(
    (r) => r.parent_id === selectedGroup?.key && r.student_id === childStudentId,
  );
  const childEnrolled = (enrolledChildrenMap[selectedGroup?.key ?? ""] ?? []).find(
    (c) => c.studentId === effectiveChildKey,
  );

  const selectParent = (key: string) => {
    setSelectedParentKey(key);
    setSelectedChildKey(null);
    // Phones swap the list for the checklist: start it at the top.
    if (!window.matchMedia("(min-width: 1024px)").matches) {
      document.querySelector("main")?.scrollTo({ top: 0 });
    }
  };

  const payerName = (tx: StripeTransaction) =>
    tx.payer_name ?? (tx.parent_id ? (parentNameMap[tx.parent_id] ?? null) : null);

  const allColumns: DataColumn<StripeTransaction>[] = [
    {
      key: "type",
      label: "Type",
      width: "20%",
      render: (tx) => (
        <span className="flex min-w-0 flex-wrap items-center gap-1.5">
          <span className="font-extrabold">{formatPaymentType(tx.payment_type)}</span>
          {tx.stripe_session_id?.startsWith("check_") && (
            <StatusPill tint="butter" size="xs">Check</StatusPill>
          )}
          {stripeUrl(tx) && (
            <a
              href={stripeUrl(tx)!}
              target="_blank"
              rel="noopener noreferrer"
              data-row-stop
              className="inline-flex h-8 w-8 items-center justify-center rounded-full text-[var(--sf-sage-deep)] opacity-60 transition hover:bg-[var(--sf-mint)] hover:opacity-100 focus-visible:opacity-100 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-[var(--sf-sky)]"
              title="View in Stripe"
              aria-label={`View in Stripe · ${formatPaymentType(tx.payment_type)} (opens in a new tab)`}
            >
              <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
            </a>
          )}
        </span>
      ),
    },
    { key: "status", label: "Status", width: "11%", render: (tx) => <TxStatusPill status={tx.status} /> },
    {
      key: "payer",
      label: "Payer",
      render: (tx) => (
        <span className="block min-w-0">
          {tx.payment_type !== "donation" && (
            <span className="block truncate font-extrabold">{payerName(tx) ?? "—"}</span>
          )}
          {tx.payer_email && <span className="block truncate text-xs font-semibold text-[var(--sf-soft)]">{tx.payer_email}</span>}
          {!tx.student_id && tx.parent_id && (enrolledChildrenMap[tx.parent_id] ?? []).length > 0 && (
            <span className="block truncate text-xs font-semibold text-[var(--sf-soft)]/80">
              {(enrolledChildrenMap[tx.parent_id] ?? []).map((c) => c.name).join(", ")}
            </span>
          )}
        </span>
      ),
    },
    { key: "amount", label: "Amount", width: "11%", render: (tx) => <span className="font-extrabold tabular-nums">{formatCents(tx.amount_cents, tx.currency)}</span> },
    {
      key: "net",
      label: "Net Amount",
      width: "11%",
      render: (tx) => <span className="tabular-nums">{tx.cover_fees ? formatCents(tx.intended_amount_cents, tx.currency) : "—"}</span>,
    },
    {
      key: "date",
      label: "Date",
      width: "13%",
      render: (tx) => (
        <span className="text-[13px] font-semibold text-[var(--sf-soft)]">
          {new Date(tx.created_at).toLocaleDateString("en-US", { year: "numeric", month: "short", day: "numeric" })}
        </span>
      ),
    },
  ];

  const parentList = (
    <MasterColumn title="Parents" labelledBy="tx-parents" className="lg:flex-1">
      <ul>
        {parentGroups.map((group) => {
          const isActive = group.key === selectedParentKey;
          const hasAwaiting = pendingRequests.some((r) => r.parent_id === group.key);
          return (
            <li key={group.key} className="border-b border-[var(--sf-ink)]/[0.06] last:border-b-0">
              <button
                type="button"
                aria-pressed={isActive}
                onClick={() => selectParent(group.key)}
                className={`flex w-full items-center gap-3 px-4 py-3 text-left transition-colors focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-inset focus-visible:ring-[var(--sf-sky)] cursor-pointer ${
                  isActive ? "bg-[var(--sf-mint)]/50" : "hover:bg-[var(--sf-cream)]"
                }`}
              >
                <PersonAvatar id={group.key} name={group.name ?? group.email} />
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-sm font-extrabold text-[var(--sf-ink)]">
                    {group.name ?? group.email ?? "Unknown"}
                  </span>
                  {group.name && (
                    <span className="block truncate text-xs font-semibold text-[var(--sf-soft)]">{group.email ?? ""}</span>
                  )}
                </span>
                <StatusPill tint={hasAwaiting ? "butter" : "mint"} size="xs" className="shrink-0 whitespace-nowrap">
                  {hasAwaiting ? "Awaiting" : "Up to date"}
                </StatusPill>
              </button>
            </li>
          );
        })}
      </ul>
    </MasterColumn>
  );

  const checklist = !selectedGroup ? (
    <div className={`${placeholderCls} lg:flex-1`}>
      <p>Select a parent to view their payment checklist</p>
    </div>
  ) : (
    <section
      aria-labelledby="tx-checklist-name"
      className="flex min-w-0 flex-col gap-4 rounded-[28px] bg-white p-4 shadow-[0_20px_50px_-30px_rgba(43,42,38,0.5)] ring-1 ring-[var(--sf-ink)]/[0.06] sm:p-5 lg:min-h-0 lg:flex-1 lg:overflow-y-auto [&>*]:shrink-0"
    >
      <div className="flex min-w-0 items-center gap-3">
        <PersonAvatar id={selectedGroup.key} name={selectedGroup.name ?? selectedGroup.email} size="md" />
        <div className="min-w-0">
          <h2 id="tx-checklist-name" className="sf-display truncate text-2xl leading-tight">{selectedName}</h2>
          {selectedGroup.name && (
            <p className="truncate text-sm font-semibold text-[var(--sf-soft)]">{selectedGroup.email}</p>
          )}
        </div>
      </div>

      {childGroups.length > 0 && effectiveChildKey && (
        <PillTabs
          label="Children"
          size="sm"
          className="!mx-0 !px-0"
          value={effectiveChildKey}
          onChange={setSelectedChildKey}
          options={childGroups.map((child) => ({ value: child.key, label: child.name }))}
        />
      )}

      <div className="grid grid-cols-1 items-start gap-4 sm:grid-cols-[repeat(auto-fit,minmax(min(100%,300px),1fr))]">
        {hasSummer && (
          <ProgramChecklist
            key={`summer-${effectiveChildKey}`}
            title="Summer 2026"
            items={SUMMER_ITEMS}
            txs={selectedChildGroup?.txs ?? []}
            program="summer_26"
            onSelectTx={setSelectedTransaction}
            parentId={selectedGroup?.key ?? null}
            parentName={selectedName}
            studentId={childStudentId}
            pendingRequests={childPending}
            enrolledChild={childEnrolled}
          />
        )}
        {hasSchoolYear && (
          <ProgramChecklist
            key={`school-${effectiveChildKey}`}
            title="School Year 2026–2027"
            items={SCHOOL_YEAR_ITEMS}
            txs={selectedChildGroup?.txs ?? []}
            program="school_year_26_27"
            onSelectTx={setSelectedTransaction}
            parentId={selectedGroup?.key ?? null}
            parentName={selectedName}
            studentId={childStudentId}
            pendingRequests={childPending}
            enrolledChild={childEnrolled}
          />
        )}
        {hasHomeschool && (
          <HomeschoolChecklist
            key={`homeschool-${effectiveChildKey}`}
            txs={selectedChildGroup?.txs ?? []}
            paidData={effectiveChildKey && effectiveChildKey !== "unknown" ? paidHomeschoolByStudent[effectiveChildKey] : undefined}
            enrolledChild={childEnrolled}
            onSelectTx={setSelectedTransaction}
            parentId={selectedGroup?.key ?? null}
            parentName={selectedName}
            studentId={childStudentId}
            pendingRequests={childPending}
          />
        )}
        {!hasSummer && !hasSchoolYear && !hasHomeschool && (
          <div className={`${placeholderCls} col-span-full`}>
            <p>No program transactions found</p>
          </div>
        )}
      </div>
    </section>
  );

  const billingHistory = selectedGroup ? (
    <MasterColumn title="Billing History" labelledBy="tx-billing" className="lg:flex-1">
      <p className="truncate border-b border-[var(--sf-ink)]/[0.06] px-4 py-3 text-sm font-extrabold text-[var(--sf-ink)]">
        {selectedName}
      </p>
      {parentBillingTransactions.length === 0 ? (
        <p className="px-4 py-16 text-center text-sm font-bold text-[var(--sf-soft)]">No transactions found</p>
      ) : (
        <ul>
          {parentBillingTransactions.map((tx) => (
            <li key={tx.id} className="border-b border-[var(--sf-ink)]/[0.06] last:border-b-0">
              <button
                type="button"
                onClick={() => setSelectedTransaction(tx)}
                className={`flex w-full flex-col gap-1 px-4 py-3 text-left transition-colors hover:bg-[var(--sf-cream)] focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-inset focus-visible:ring-[var(--sf-sky)] cursor-pointer ${
                  selectedTransaction?.id === tx.id ? "bg-[var(--sf-mint)]/45" : ""
                }`}
              >
                <span className="flex items-center justify-between gap-2">
                  <span className="truncate text-sm font-extrabold text-[var(--sf-ink)]">{formatPaymentType(tx.payment_type)}</span>
                  <span className="shrink-0 text-sm font-extrabold tabular-nums">{formatCents(tx.amount_cents, tx.currency)}</span>
                </span>
                <span className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs font-semibold text-[var(--sf-soft)]">
                  <span>{new Date(tx.created_at).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" })}</span>
                  {tx.student_id && studentMap[tx.student_id] && (
                    <>
                      <span aria-hidden="true">·</span>
                      <span className="truncate">{studentMap[tx.student_id]}</span>
                    </>
                  )}
                  <span aria-hidden="true">·</span>
                  <TxStatusPill status={tx.status} />
                </span>
              </button>
            </li>
          ))}
        </ul>
      )}
    </MasterColumn>
  ) : undefined;

  return (
    <div className="flex flex-col gap-5">
      <AdminPageHeader
        title="Transactions"
        subtitle={`${parentGroups.length} parent${parentGroups.length === 1 ? "" : "s"} · ${localTransactions.length} transaction${localTransactions.length === 1 ? "" : "s"}`}
        actions={
          <ToggleSwitch checked={showAllTransactions} onChange={setShowAllTransactions} label="All Transactions" />
        }
      />

      {showAllTransactions ? (
        localTransactions.length === 0 ? (
          <EmptyState emoji="💳" title="No transactions found" />
        ) : (
          <DataTable
            caption="All transactions"
            columns={allColumns}
            rows={localTransactions}
            rowKey={(tx) => tx.id}
            rowLabel={(tx) => `Open ${formatPaymentType(tx.payment_type)} · ${payerName(tx) ?? tx.payer_email ?? formatCents(tx.amount_cents, tx.currency)}`}
            onRowClick={setSelectedTransaction}
            activeKey={selectedTransaction?.id ?? null}
            renderCard={(tx) => (
              <span className="flex min-w-0 flex-col gap-1.5">
                <span className="flex min-w-0 items-start justify-between gap-3">
                  <span className="min-w-0">
                    <span className="block truncate text-[15px] font-extrabold">
                      {tx.payment_type !== "donation" ? (payerName(tx) ?? tx.payer_email ?? "—") : (tx.payer_email ?? "—")}
                    </span>
                    {tx.payment_type !== "donation" && tx.payer_email && payerName(tx) && (
                      <span className="block truncate text-sm font-semibold text-[var(--sf-soft)]">{tx.payer_email}</span>
                    )}
                  </span>
                  <span className="shrink-0 text-[15px] font-extrabold tabular-nums">{formatCents(tx.amount_cents, tx.currency)}</span>
                </span>
                <span className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs font-bold text-[var(--sf-soft)]">
                  <TxStatusPill status={tx.status} />
                  <span>{formatPaymentType(tx.payment_type)}</span>
                  {tx.stripe_session_id?.startsWith("check_") && <StatusPill tint="butter" size="xs">Check</StatusPill>}
                  <span aria-hidden="true">·</span>
                  <span>{new Date(tx.created_at).toLocaleDateString("en-US", { year: "numeric", month: "short", day: "numeric" })}</span>
                </span>
              </span>
            )}
          />
        )
      ) : (
        <MasterDetail
          list={parentList}
          detail={checklist}
          aside={billingHistory}
          selected={!!selectedGroup}
          onBack={() => setSelectedParentKey(null)}
          backLabel="Parents"
          mainLabel="Checklist"
          asideLabel="Billing History"
        />
      )}

      <TransactionDetailSidebar
        transaction={selectedTransaction}
        onClose={() => setSelectedTransaction(null)}
        onDeleted={handleDeleted}
      />
    </div>
  );
}
