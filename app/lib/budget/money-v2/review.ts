import type { ExpenseInput, MonthRow } from "./analyze";
import { toCents } from "./analyze";
import { INCOME_CATEGORIES, groupOfCategory } from "./chart-of-accounts";

/** A likely mistake with a known answer: move this expense to `to`. */
export type Fix = { expense: ExpenseInput; to: string; why: string };

export type Review = {
  fixes: Fix[];
  /** Spending filed under an income name, or a category v2 doesn't know. */
  unsorted: ExpenseInput[];
  adjustments: ExpenseInput[];
  duplicates: ExpenseInput[][];
  missingMonths: string[];
};

const RULES: { to: string; why: string; test: (e: ExpenseInput) => boolean }[] = [
  {
    to: "Owner Pay",
    why: "Looks like owner pay",
    test: (e) => /owner'?s? (pay|salary|draw)/i.test(e.expense_name),
  },
  {
    to: "Property Purchase",
    why: "Payment to a title company",
    test: (e) => /independence title/i.test(e.expense_name),
  },
  {
    to: "Security Deposit",
    why: "A deposit, not monthly rent",
    test: (e) => e.category === "Rent" && /\bdeposit\b/i.test(e.expense_name),
  },
];

/** Small repeat purchases on one day are normal, so only flag matches from this amount up. */
const DUPLICATE_FROM_CENTS = 2500;

export function reviewBooks(expenses: ExpenseInput[], months: MonthRow[]): Review {
  const fixes: Fix[] = [];
  for (const expense of expenses) {
    const rule = RULES.find((r) => r.test(expense));
    if (rule && expense.category !== rule.to) fixes.push({ expense, to: rule.to, why: rule.why });
  }
  const fixing = new Set(fixes.map((f) => f.expense.id));

  const sameDay = new Map<string, ExpenseInput[]>();
  for (const e of expenses) {
    if (toCents(e.amount) < DUPLICATE_FROM_CENTS) continue;
    const key = `${e.expense_date}|${toCents(e.amount)}|${e.expense_name.trim().toLowerCase()}`;
    sameDay.set(key, [...(sameDay.get(key) ?? []), e]);
  }

  return {
    fixes,
    unsorted: expenses.filter(
      (e) =>
        !fixing.has(e.id) &&
        (INCOME_CATEGORIES.includes(e.category) || groupOfCategory(e.category).id === "unsorted"),
    ),
    adjustments: expenses.filter((e) => /amex adjustment|adj redist/i.test(e.expense_name)),
    duplicates: [...sameDay.values()].filter((list) => list.length > 1),
    missingMonths: months.filter((m) => m.expensesMissing && m.moneyIn > 0).map((m) => m.month),
  };
}

export const reviewCount = (r: Review): number =>
  r.fixes.length + r.unsorted.length + r.adjustments.length + r.duplicates.length + r.missingMonths.length;
