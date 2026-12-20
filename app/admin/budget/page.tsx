"use client";

import { useState, useEffect, useCallback } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { AdminPage, AdminPageHeader } from "../_garden/AdminPage";
import { PillTabs } from "@/app/parent/_garden/tabs";
import { Spinner } from "@/app/parent/_garden/ui";
import { getStripeTransactions } from "@/app/actions/getStripeTransactions";
import { ForecastTab } from "./ForecastTab";
import { ProfitAndLossTab } from "./ProfitAndLossTab";
import { CashSnapshotTab } from "./CashSnapshotTab";
import {
  BudgetExpense,
  BudgetIncome,
  BudgetLineItem,
  StripeTransaction,
  supabase,
} from "./parts";
import { AnalysisTab } from "./tabs/AnalysisTab";
import { BudgetTab } from "./tabs/BudgetTab";
import { ExpensesTab } from "./tabs/ExpensesTab";
import { MercuryTab } from "./tabs/MercuryTab";
import { OverviewTab } from "./tabs/OverviewTab";
import { RevenueTab } from "./tabs/RevenueTab";
import { SummerAnalysisTab } from "./tabs/SummerAnalysisTab";
import { TaxesTab } from "./tabs/TaxesTab";

const TABS = [
  "Overview",
  "Budget",
  "Forecast",
  "Expenses",
  "Revenue",
  "Profit & Loss",
  "Cash Snapshot",
  "Taxes",
  "Analysis",
  "Summer Program Analysis",
  "Mercury",
] as const;
type Tab = (typeof TABS)[number];

// ─── Main Page ────────────────────────────────────────────────────────────────

export default function BudgetPage() {
  const db = supabase();
  const [activeTab, setActiveTab] = useState<Tab>("Overview");
  const [lineItems, setLineItems] = useState<BudgetLineItem[]>([]);
  const [expenses, setExpenses] = useState<BudgetExpense[]>([]);
  const [income, setIncome] = useState<BudgetIncome[]>([]);
  const [stripeTransactions, setStripeTransactions] = useState<
    StripeTransaction[]
  >([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const fetchAll = useCallback(async (options?: { showLoading?: boolean }) => {
    if (options?.showLoading) {
      setLoading(true);
      setError(null);
    }
    const [liRes, expRes, incRes] = await Promise.all([
      db.schema("budget").from("line_items").select("*").order("sort_order"),
      db
        .schema("budget")
        .from("expenses")
        .select("*")
        .eq("is_deleted", false)
        .order("expense_date", { ascending: false }),
      db
        .schema("budget")
        .from("income")
        .select("*")
        .order("income_date", { ascending: false }),
    ]);
    if (liRes.error || expRes.error || incRes.error) {
      setError(
        "Failed to load budget data. Make sure you have super_admin access.",
      );
    } else {
      setLineItems((liRes.data as BudgetLineItem[]) ?? []);
      setExpenses((expRes.data as BudgetExpense[]) ?? []);
      setIncome((incRes.data as BudgetIncome[]) ?? []);
    }
    const txData = await getStripeTransactions();
    setStripeTransactions(txData as StripeTransaction[]);
    setLoading(false);
  }, []);

  useEffect(() => {
    let cancelled = false;

    async function loadInitialBudget() {
      const [liRes, expRes, incRes] = await Promise.all([
        db.schema("budget").from("line_items").select("*").order("sort_order"),
        db
          .schema("budget")
          .from("expenses")
          .select("*")
          .eq("is_deleted", false)
          .order("expense_date", { ascending: false }),
        db
          .schema("budget")
          .from("income")
          .select("*")
          .order("income_date", { ascending: false }),
      ]);
      if (cancelled) return;
      if (liRes.error || expRes.error || incRes.error) {
        setError(
          "Failed to load budget data. Make sure you have super_admin access.",
        );
      } else {
        setLineItems((liRes.data as BudgetLineItem[]) ?? []);
        setExpenses((expRes.data as BudgetExpense[]) ?? []);
        setIncome((incRes.data as BudgetIncome[]) ?? []);
      }
      const txData = await getStripeTransactions();
      if (cancelled) return;
      setStripeTransactions(txData as StripeTransaction[]);
      setLoading(false);
    }

    void loadInitialBudget();
    return () => {
      cancelled = true;
    };
  }, []);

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
        {activeTab === "Forecast" ? (
          <AnimatePresence mode="wait">
            <motion.div
              key={activeTab}
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -8 }}
              transition={{ duration: 0.2 }}
            >
              <ForecastTab />
            </motion.div>
          </AnimatePresence>
        ) : loading ? (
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
              {activeTab === "Profit & Loss" && (
                <ProfitAndLossTab
                  stripeTransactions={stripeTransactions}
                  expenses={expenses}
                />
              )}
              {activeTab === "Cash Snapshot" && <CashSnapshotTab />}
              {activeTab === "Taxes" && (
                <TaxesTab expenses={expenses} income={income} />
              )}
              {activeTab === "Analysis" && (
                <AnalysisTab
                  lineItems={lineItems}
                  expenses={expenses}
                  income={income}
                />
              )}
              {activeTab === "Summer Program Analysis" && (
                <SummerAnalysisTab
                  lineItems={lineItems}
                  expenses={expenses}
                  income={income}
                />
              )}
              {activeTab === "Mercury" && <MercuryTab />}
            </motion.div>
          </AnimatePresence>
        )}
        </div>
      </div>
    </AdminPage>
  );
}
