# Mercury import — categorization reference

## Fetch window

Use Mercury `postedStart` / `postedEnd`, `status: ["sent"]`, and Pacific time (`America/Los_Angeles`) for the requested calendar month.

Pad the Mercury query by one day on each side, then let the script keep rows whose Pacific `postedAt` falls in the month.

## Include

- Send Money / wires (`outgoingPayment`)
- Bank debits (`other`) such as insurance, Honda, Stripe fees
- Mercury IO card purchases (`creditCardTransaction`)

## Exclude

| Reason | How to recognize |
|--------|------------------|
| Incoming / refunds | `amount >= 0` |
| American Express | `counterpartyName` is American Express, or bank description contains `AMEX` |
| Internal transfers | `kind` is `internalTransfer`, or bank description is `Transfer between your Mercury accounts` |
| Mercury card payoff | `counterpartyName` is Mercury Credit, or bank description is `IO PAYMENT` |

Do not subtract incoming refunds from the outgoing total.

## Expense name aliases

| Mercury `counterpartyName` | `expense_name` |
|----------------------------|----------------|
| Zelinda Melo | Zelinda Pay |
| Joy Paige | Joy Pay |
| Edith DeLuna | Edith Pay |
| The Gospel Fellowship Austin | Rent |

Other rows keep the Mercury counterparty name.

## Rule source (keep in sync)

| File | Used by |
|------|---------|
| [`app/lib/budget/categorize-expense.ts`](../../../app/lib/budget/categorize-expense.ts) | App / future server use |
| [`scripts/lib/categorize-expense.mjs`](../../../scripts/lib/categorize-expense.mjs) | Mercury import script, Amex import script, `apply-expense-categories.mjs` |

First matching regex wins. Unmatched merchants default to **Supplies & Materials**.

## Categories and example Mercury payees

| Category | Example patterns / payees |
|----------|---------------------------|
| Teacher Pay | Zelinda Pay, Joy Pay, Edith Pay |
| Contractor / 1099 | Craig Wilkerson, Darleen Rodriguez |
| Rent | Rent, Gospel Fellowship |
| Insurance | National General, Anthem, BCBS |
| Administrative | USPS, Stripe |
| Professional Services | Checkr |
| Property Purchase | Independence Title |
| Owner Pay | Owner pay, Owner's salary |
| Fuel & Transportation | Honda |
| Supplies & Materials | Walmart |

On every import, scan Supplies & Materials rows that did not match an explicit supplies merchant rule. Propose recategorization before insert when those unmatched merchants clearly belong elsewhere.

## Idempotency key

`notes` begins with `Mercury tracking: {trackingNumber}` (Mercury `trackingNumber` or transaction `id`). Re-importing the same payment should match existing rows via `trackingCheckSql`.

`@teacher-pay-import` writes the same tracking prefix for payroll. If November teacher pay is already present, skip those rows.

## `categorySummary` format

From `node scripts/mercury-to-expenses-sql.mjs ... --json`:

```json
{
  "categorySummary": {
    "Property Purchase": { "count": 1, "total": 26000 },
    "Teacher Pay": { "count": 5, "total": 6063.67 },
    "Rent": { "count": 1, "total": 5000 }
  }
}
```

- **`count`**: number of expense rows in that category
- **`total`**: sum of `amount` (USD, two decimal places)
- Totals across categories should equal top-level `total` in the JSON payload

When presenting to the user, format as a short table sorted by `total` descending.

## After import validation

1. Admin → **Budget** → **Expenses** tab: use the spending breakdown for the imported month filter.
2. Supabase spot-check:

```sql
SELECT category, COUNT(*) AS count, ROUND(SUM(amount)::numeric, 2) AS total
FROM budget.expenses
WHERE is_deleted = false
  AND payment_method IN ('Mercury', 'Mercury CC')
  AND notes LIKE 'Mercury tracking: %'
  AND expense_date >= '2026-11-01'
  AND expense_date < '2026-12-01'
GROUP BY category
ORDER BY total DESC;
```

Replace dates with the import month's `[monthStart, monthEndExclusive)`.

## Notes format after import

```
Mercury tracking: rttr_3M4nuN799WEP4RrLDi7wEafMmfC
Pay period 11/01 - 11/15: 50h 52min from Sage Field LLC
```
