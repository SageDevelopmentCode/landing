"use client";

import { useState, useEffect, useCallback } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { AdminPage, AdminPageHeader } from "../_garden/AdminPage";
import { PillTabs } from "@/app/parent/_garden/tabs";
import { Spinner } from "@/app/parent/_garden/ui";
import { getStripeTransactions } from "@/app/actions/getStripeTransactions";
import { fetchAllRows } from "@/app/lib/budget/fetch-all";
import { ProfitAndLossTab } from "./ProfitAndLossTab";
import { CashSnapshotTab } from "./CashSnapshotTab";
import {
  BudgetExpense,
  BudgetLineItem,
  StripeTransaction,
  supabase,
} from "./parts";
import { BudgetTab } from "./tabs/BudgetTab";
import { ExpensesTab } from "./tabs/ExpensesTab";
import { MercuryTab } from "./tabs/MercuryTab";
import { OverviewTab } from "./tabs/OverviewTab";
import { RevenueTab } from "./tabs/RevenueTab";
import { MoneyV2Tab } from "./v2/MoneyV2Tab";

const TABS = [
  "Overview",
  "Budget",
  "Expenses",
  "Revenue",
  "Expenses & Revenue v2",
  "Profit & Loss",
  "Cash Snapshot",
  "Mercury",
] as const;
type Tab = (typeof TABS)[number];

type BudgetData = {
  lineItems: BudgetLineItem[];
  expenses: BudgetExpense[];
  stripeTransactions: StripeTransaction[];
};

const LOAD_ERROR =
  "Failed to load budget data. Make sure you have super_admin access.";

/** Everything the tabs need. Throws when any part fails, so a gap never looks like a zero. */
async function loadBudgetData(): Promise<BudgetData> {
  const db = supabase();
  const [liRes, expRes, transactions] = await Promise.all([
    db.schema("budget").from("line_items").select("*").order("sort_order"),
    fetchAllRows<BudgetExpense>((from, to) =>
      db
        .schema("budget")
        .from("expenses")
        .select("*")
        .eq("is_deleted", false)
        .order("expense_date", { ascending: false })
        .order("id")
        .range(from, to),
    ),
    getStripeTransactions(),
  ]);
  if (liRes.error || expRes.error) throw new Error(LOAD_ERROR);
  return {
    lineItems: (liRes.data as BudgetLineItem[]) ?? [],
    expenses: expRes.data ?? [],
    stripeTransactions: transactions as StripeTransaction[],
  };
}

// ─── Main Page ────────────────────────────────────────────────────────────────

export default function BudgetPage() {
  const [activeTab, setActiveTab] = useState<Tab>("Overview");
  const [lineItems, setLineItems] = useState<BudgetLineItem[]>([]);
  const [expenses, setExpenses] = useState<BudgetExpense[]>([]);
  const [stripeTransactions, setStripeTransactions] = useState<
    StripeTransaction[]
  >([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const applyData = useCallback((data: BudgetData) => {
    setLineItems(data.lineItems);
    setExpenses(data.expenses);
    setStripeTransactions(data.stripeTransactions);
  }, []);

  /** Reload everything. Without `showLoading` the open tab stays mounted, so it keeps its state. */
  const fetchAll = useCallback(
    async (options?: { showLoading?: boolean }): Promise<boolean> => {
      if (options?.showLoading) {
        setLoading(true);
        setError(null);
      }
      try {
        applyData(await loadBudgetData());
        return true;
      } catch {
        if (options?.showLoading) setError(LOAD_ERROR);
        return false;
      } finally {
        setLoading(false);
      }
    },
    [applyData],
  );

  useEffect(() => {
    let cancelled = false;
    loadBudgetData()
      .then((data) => {
        if (!cancelled) applyData(data);
      })
      .catch(() => {
        if (!cancelled) setError(LOAD_ERROR);
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [applyData]);

  return (
    <AdminPage width="wide">
      <div className="flex flex-col gap-6">
        {/* Header */}
        <AdminPageHeader title="Budget Control Center" subtitle="Financial overview — super admin only" />

        {/* Tab bar */}
        <PillTabs
          label="Budget sections"
          options={TABS.map((tab) => ({ value: tab, label: tab }))}
          value={activeTab}
          onChange={setActiveTab}
        />

        <div role="tabpanel" aria-label={activeTab} className="min-w-0">
        {/* Content */}
        {loading ? (
          <div className="flex items-center justify-center py-24 text-[var(--sf-soft)]" role="status">
            <div className="flex flex-col items-center gap-3 text-center">
              <Spinner className="h-8 w-8 text-[var(--sf-sage)]" />
              <p className="text-sm font-semibold">Loading budget data…</p>
            </div>
          </div>
        ) : error ? (
          <div role="alert" className="rounded-[20px] bg-[var(--sf-coral)]/20 p-5 text-sm font-bold text-[var(--sf-coral-deep)]">
            {error}
          </div>
        ) : (
          <AnimatePresence mode="wait">
            <motion.div
              key={activeTab}
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -8 }}
              transition={{ duration: 0.2 }}
            >
              {activeTab === "Overview" && (
                <OverviewTab
                  lineItems={lineItems}
                  expenses={expenses}
                  stripeTransactions={stripeTransactions}
                />
              )}
              {activeTab === "Budget" && (
                <BudgetTab
                  lineItems={lineItems}
                  expenses={expenses}
                  onRefresh={() => fetchAll({ showLoading: true })}
                />
              )}
              {activeTab === "Expenses" && (
                <ExpensesTab
                  expenses={expenses}
                  lineItems={lineItems}
                  onRefresh={() => fetchAll({ showLoading: true })}
                />
              )}
              {activeTab === "Revenue" && (
                <RevenueTab
                  transactions={stripeTransactions}
                  onRefresh={() => fetchAll({ showLoading: true })}
                />
              )}
              {activeTab === "Expenses & Revenue v2" && (
                <MoneyV2Tab
                  expenses={expenses}
                  transactions={stripeTransactions}
                  lineItems={lineItems}
                  onRefresh={fetchAll}
                />
              )}
              {activeTab === "Profit & Loss" && (
                <ProfitAndLossTab
                  stripeTransactions={stripeTransactions}
                  expenses={expenses}
                />
              )}
              {activeTab === "Cash Snapshot" && <CashSnapshotTab />}
              {activeTab === "Mercury" && <MercuryTab />}
            </motion.div>
          </AnimatePresence>
        )}
        </div>
      </div>
    </AdminPage>
  );
}
