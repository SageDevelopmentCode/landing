---
name: mercury-expenses-import
description: Import posted Mercury outgoing transactions for a given month into budget.expenses via Supabase. Use when the user asks to import Mercury expenses, monthly Mercury spend for the budget admin page, or references @mercury-expenses-import with a month.
---

# Mercury Expenses Import

Import Sage Field LLC Mercury outgoing spend into `budget.expenses` for the Admin Budget → Expenses tab.

## When to use

- User asks to import Mercury expenses for a month
- User references `@mercury-expenses-import` with a month (e.g. November 2026)
- Monthly Mercury bookkeeping for budget P&amp;L, excluding Amex card spend already imported by `@amex-expenses-import`

## Prerequisites

- Mercury MCP (`plugin-mercury-mercury`) connected
- Supabase MCP (`user-supabase`) for INSERT
- Sage Field project ID: `vonuwpzepwrbdlectspd`
- Read the Mercury MCP skill before fetching: complete pagination, `postedStart` / `postedEnd`, `status: ["sent"]`, and debit-sign rules

## Workflow

Copy this checklist and track progress:

```
- [ ] Step 1: Anchor date and fetch posted Mercury transactions
- [ ] Step 2: Save JSON + run script (auto-categorize)
- [ ] Step 3: Analyze categorySummary — confirm with user before insert
- [ ] Step 4: Check for existing imports (idempotency)
- [ ] Step 5: Execute INSERT via Supabase MCP
- [ ] Step 6: Verify count, total, and categories
- [ ] Step 7: Report results and caveats
```

### Step 1: Fetch Mercury transactions

1. Call Mercury `getCurrentDate`. Derive `--month YYYY-MM` from the user request relative to today.
2. Call `getOrganization` and confirm `legalBusinessName` is Sage Field LLC.
3. Fetch posted transactions across accounts:

```
listTransactions({
  postedStart: "{day before month start}",
  postedEnd: "{day after month end}",
  status: ["sent"],
  limit: 300
})
```

Use a one-day pad on each side so Pacific-time month edges are not missed. Example for November 2026: `postedStart: 2026-10-31`, `postedEnd: 2026-12-01`.

Paginate with `start_after` until `page.nextPage` is absent. If a response is truncated, discard it and retry with a smaller limit. Merge pages and dedupe by transaction `id`.

Keep fields: `id`, `amount`, `postedAt`, `counterpartyName`, `bankDescription`, `note`, `kind`, `status`, `trackingNumber`, `accountId`, `cardId`.

For kept outgoing rows, call `getTransactionById` when `externalMemo` is missing so rent, payroll, and contractor memos land in `notes`.

### Step 2: Run script

Save the merged JSON, then:

```bash
node scripts/mercury-to-expenses-sql.mjs \
  --input /path/to/mercury-month-txs.json \
  --month 2026-11 \
  --json
```

For a quick preview without SQL:

```bash
node scripts/mercury-to-expenses-sql.mjs \
  --input /path/to/mercury-month-txs.json \
  --month 2026-11 \
  --dry-run
```

The script:

- Keeps posted outgoing rows whose **Pacific** `postedAt` falls in the requested month
- Skips incoming credits/refunds, American Express payments, Mercury-to-Mercury transfers, and Mercury Credit `IO PAYMENT` card payoffs
- Maps teacher counterparties to `Zelinda Pay` / `Joy Pay` / `Edith Pay`, and Gospel Fellowship to `Rent`
- Auto-categorizes with [`scripts/lib/categorize-expense.mjs`](../../../scripts/lib/categorize-expense.mjs)

Maps to `budget.expenses` columns:

| DB column | Source |
|-----------|--------|
| `expense_name` | Readable payee (`Zelinda Pay`, `Rent`, `Walmart`, `Independence Title`) |
| `amount` | Absolute value of the Mercury debit |
| `expense_date` | Pacific date from `postedAt` |
| `payment_method` | `Mercury` for bank debits; `Mercury CC` for Mercury IO card purchases (`creditCardTransaction`) |
| `category` | Rule engine on expense name + notes |
| `notes` | `Mercury tracking: {trackingNumber or id}` + memo / bank description |

Capture from `--json` output: `count`, `total`, `monthStart`, `monthEndExclusive`, **`categorySummary`**, `rows`, `skipped`, `sql`, `batches`, `duplicateCheckSql`, `trackingCheckSql`, and `categoryVerifySql`.

### Step 3: Analyze categories (before insert)

Always do this scan on every import.

1. Present **`categorySummary`** to the user: for each category, show `count` and `total` (dollars). Sort by `total` descending.
2. Scan every `Supplies & Materials` row that did **not** match an explicit supplies merchant rule. Unmatched merchants land in Supplies only because it is the default.
3. Propose recategorization for unmatched merchants that clearly belong in another budget category.
4. After the user confirms the proposed recategorization, edit **both** rule files:
   - [`app/lib/budget/categorize-expense.ts`](../../../app/lib/budget/categorize-expense.ts)
   - [`scripts/lib/categorize-expense.mjs`](../../../scripts/lib/categorize-expense.mjs)
5. Re-run Step 2 after rule changes.
6. Present the **final** `categorySummary` and wait for confirmation. Do **not** insert until the user confirms the breakdown looks reasonable.

### Step 4: Idempotency check

Run `trackingCheckSql` from the script output via Supabase MCP `execute_sql`. If any tracking id already exists in `notes`, warn and skip re-inserting those rows.

Also run `duplicateCheckSql`:

```sql
SELECT COUNT(*) AS count, COALESCE(SUM(amount), 0) AS total
FROM budget.expenses
WHERE is_deleted = false
  AND payment_method IN ('Mercury', 'Mercury CC')
  AND notes LIKE 'Mercury tracking: %'
  AND expense_date >= '{monthStart}'
  AND expense_date < '{monthEndExclusive}';
```

If `count > 0` for a fresh import month, investigate duplicates before proceeding. Teacher-pay rows imported by `@teacher-pay-import` use the same `Mercury tracking:` prefix, so this check also catches payroll already on the Expenses tab.

Also look for manual Mercury rent rows in the same month (`expense_name` like `Rent%`, `payment_method` like `Mercury%`) that would double-count rent.

### Step 5: Execute INSERT

Use Supabase MCP `execute_sql` on project `vonuwpzepwrbdlectspd`.

- Prefer the `batches` array from script output (32 rows per batch) when the full `sql` is large
- Run each batch sequentially via `execute_sql`
- Target table: `budget.expenses` in the `budget` schema

```sql
INSERT INTO budget.expenses (expense_name, category, amount, payment_method, expense_date, notes)
VALUES (...);
```

### Step 6: Verify

Re-run `duplicateCheckSql`. The result must match the script's `count` and `total`.

Then run `categoryVerifySql` and compare to `categorySummary`. If counts or totals differ, investigate before reporting success.

### Step 7: Report

Tell the user:

- Number of expenses imported
- Total dollar amount
- Month/date range covered (Pacific time)
- **Category breakdown**
- Reminders:
  - American Express payments are excluded because those charges are imported from the Amex CSV
  - Transfers between Mercury accounts are excluded
  - Mercury Credit `IO PAYMENT` rows are excluded so IO card purchases are not counted twice
  - Incoming refunds are not subtracted
  - `@teacher-pay-import` should skip tracking ids already imported by this skill
  - Category names use `&` / `/` to match `CATEGORIES` in `app/admin/budget/parts.tsx`
  - Expenses tab shows a spending breakdown donut after import

## Flags

| Flag | Effect |
|------|--------|
| `--json` | Full payload including `categorySummary`, `rows`, and `skipped` |
| `--dry-run` | Count, total, category summary — no SQL |
| `--no-auto-categorize` | Single `--category=` for all rows |
| `--category="..."` | Used only with `--no-auto-categorize` |

## Example usage

User message:

> @mercury-expenses-import import November 2026

Agent actions:

1. Read this skill
2. Mercury fetch → JSON file
3. `node scripts/mercury-to-expenses-sql.mjs --input ... --month 2026-11 --json`
4. Show `categorySummary`, scan unmatched Supplies merchants, propose recategorization
5. After confirmation, update both rule files if needed and re-run the parser
6. Show the final breakdown → user confirms
7. Tracking/duplicate check → insert batches → verify
8. Report count, total, and category breakdown

## Reference

- [reference.md](reference.md) — exclusions, aliases, rule categories, idempotency
- Script: [`scripts/mercury-to-expenses-sql.mjs`](../../../scripts/mercury-to-expenses-sql.mjs)
- Rules: [`scripts/lib/categorize-expense.mjs`](../../../scripts/lib/categorize-expense.mjs), [`app/lib/budget/categorize-expense.ts`](../../../app/lib/budget/categorize-expense.ts)
- Related: [`@amex-expenses-import`](../amex-expenses-import/SKILL.md), [`@teacher-pay-import`](../teacher-pay-import/SKILL.md)
- Schema: `budget.expenses`
- UI: [`app/admin/budget/page.tsx`](../../../app/admin/budget/page.tsx) (Expenses tab + spending breakdown)
