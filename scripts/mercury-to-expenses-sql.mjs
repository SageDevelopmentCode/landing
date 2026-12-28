#!/usr/bin/env node
import fs from 'node:fs'
import path from 'node:path'
import {
  categorizeExpense,
  DEFAULT_EXPENSE_CATEGORY,
  summarizeByCategory,
} from './lib/categorize-expense.mjs'

const PAYMENT_METHOD = 'Mercury'
const PAYMENT_METHOD_CARD = 'Mercury CC'
const PAYMENT_METHODS_SQL = `'${PAYMENT_METHOD}', '${PAYMENT_METHOD_CARD}'`
const BATCH_SIZE = 32
const PACIFIC_TZ = 'America/Los_Angeles'

/** Mercury counterpartyName → budget expense_name */
const EXPENSE_NAME_ALIASES = [
  { match: /^zelinda melo$/i, expenseName: 'Zelinda Pay' },
  { match: /^joy paige$/i, expenseName: 'Joy Pay' },
  { match: /^edith deluna$/i, expenseName: 'Edith Pay' },
  { match: /gospel fellowship/i, expenseName: 'Rent' },
]

function parseArgs(argv) {
  const args = {
    inputPath: null,
    month: null,
    dryRun: false,
    json: false,
    autoCategorize: true,
    category: DEFAULT_EXPENSE_CATEGORY,
  }

  for (let i = 0; i < argv.length; i++) {
    const arg = argv[i]
    if (arg === '--dry-run') args.dryRun = true
    else if (arg === '--json') args.json = true
    else if (arg === '--no-auto-categorize') args.autoCategorize = false
    else if (arg.startsWith('--category=')) {
      args.category = arg.slice('--category='.length)
    } else if (arg === '--input' && argv[i + 1]) {
      args.inputPath = argv[++i]
    } else if (arg.startsWith('--input=')) {
      args.inputPath = arg.slice('--input='.length)
    } else if (arg === '--month' && argv[i + 1]) {
      args.month = argv[++i]
    } else if (arg.startsWith('--month=')) {
      args.month = arg.slice('--month='.length)
    } else if (!arg.startsWith('-') && !args.inputPath && arg.endsWith('.json')) {
      args.inputPath = arg
    }
  }

  if (!args.inputPath || !args.month) {
    console.error(
      'Usage: node scripts/mercury-to-expenses-sql.mjs --input <mercury.json> --month YYYY-MM [--dry-run] [--json] [--no-auto-categorize] [--category="Supplies & Materials"]',
    )
    process.exit(1)
  }

  if (!/^\d{4}-\d{2}$/.test(args.month)) {
    console.error(`Invalid --month (expected YYYY-MM): ${args.month}`)
    process.exit(1)
  }

  return args
}

function escSql(value) {
  return String(value).replace(/'/g, "''")
}

function firstDayAfterMonth(yyyyMm) {
  const [year, month] = yyyyMm.split('-').map(Number)
  const nextMonth = month === 12 ? 1 : month + 1
  const nextYear = month === 12 ? year + 1 : year
  return `${nextYear}-${String(nextMonth).padStart(2, '0')}-01`
}

function monthBounds(yyyyMm) {
  return {
    monthStart: `${yyyyMm}-01`,
    monthEndExclusive: firstDayAfterMonth(yyyyMm),
  }
}

function parseMercuryJson(filePath) {
  const raw = fs.readFileSync(filePath, 'utf8')
  const parsed = JSON.parse(raw)
  if (Array.isArray(parsed)) return parsed
  if (Array.isArray(parsed.transactions)) return parsed.transactions
  throw new Error('JSON must be an array or { transactions: [...] }')
}

function postedDatePacific(iso) {
  if (!iso) return null
  const date = new Date(iso)
  if (Number.isNaN(date.getTime())) return null
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: PACIFIC_TZ,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(date)
}

function expenseNameForTransaction(tx) {
  const counterparty = String(tx.counterpartyName ?? '').trim()
  for (const alias of EXPENSE_NAME_ALIASES) {
    if (alias.match.test(counterparty)) return alias.expenseName
  }
  return counterparty || String(tx.bankDescription ?? '').trim() || 'Mercury expense'
}

function isAmericanExpress(tx) {
  const counterparty = String(tx.counterpartyName ?? '')
  const bank = String(tx.bankDescription ?? '')
  return /american express/i.test(counterparty) || /\bamex\b/i.test(bank)
}

function isInternalTransfer(tx) {
  const kind = String(tx.kind ?? '')
  const bank = String(tx.bankDescription ?? '')
  return (
    kind === 'internalTransfer' ||
    /transfer between your mercury accounts/i.test(bank)
  )
}

function isMercuryCardPayoff(tx) {
  const counterparty = String(tx.counterpartyName ?? '')
  const bank = String(tx.bankDescription ?? '')
  return /mercury credit/i.test(counterparty) || /^io payment$/i.test(bank.trim())
}

function trackingId(tx) {
  return tx.trackingNumber || tx.id || 'unknown'
}

function paymentMethodForTransaction(tx) {
  return tx.kind === 'creditCardTransaction' ? PAYMENT_METHOD_CARD : PAYMENT_METHOD
}

function buildNotes(tx) {
  const tracking = trackingId(tx)
  const detail = (
    tx.externalMemo ||
    tx.note ||
    tx.bankDescription ||
    ''
  )
    .toString()
    .trim()
  return detail
    ? `Mercury tracking: ${tracking}\n${detail}`
    : `Mercury tracking: ${tracking}`
}

function skipReasons(tx, monthStart, monthEndExclusive) {
  const reasons = []
  const amount = Number(tx.amount)

  if (tx.status && tx.status !== 'sent') {
    reasons.push(`status=${tx.status}`)
  }
  if (Number.isNaN(amount) || amount >= 0) {
    reasons.push('not outgoing')
  }
  if (isAmericanExpress(tx)) reasons.push('american express')
  if (isInternalTransfer(tx)) reasons.push('internal transfer')
  if (isMercuryCardPayoff(tx)) reasons.push('mercury credit payoff')

  const expenseDate = postedDatePacific(tx.postedAt)
  if (!expenseDate || expenseDate < monthStart || expenseDate >= monthEndExclusive) {
    reasons.push(`postedAt=${tx.postedAt ?? 'n/a'}`)
  }

  return reasons
}

function filterTransactions(transactions, month, { autoCategorize, category }) {
  const { monthStart, monthEndExclusive } = monthBounds(month)
  const rows = []
  const skipped = []
  const seen = new Set()

  for (const tx of transactions) {
    const id = tx.id || trackingId(tx)
    if (seen.has(id)) {
      skipped.push({
        id: tx.id,
        counterpartyName: tx.counterpartyName,
        postedAt: tx.postedAt,
        amount: tx.amount,
        reasons: ['duplicate id'],
      })
      continue
    }
    seen.add(id)

    const reasons = skipReasons(tx, monthStart, monthEndExclusive)
    if (reasons.length > 0) {
      skipped.push({
        id: tx.id,
        counterpartyName: tx.counterpartyName,
        postedAt: tx.postedAt,
        amount: tx.amount,
        reasons,
      })
      continue
    }

    const amount = Math.abs(Number(tx.amount))
    const expense_name = expenseNameForTransaction(tx)
    const notes = buildNotes(tx)
    const resolvedCategory = autoCategorize
      ? categorizeExpense(expense_name, notes)
      : category

    rows.push({
      mercury_id: tx.id,
      mercury_tracking: trackingId(tx),
      rawCounterparty: tx.counterpartyName ?? null,
      kind: tx.kind ?? null,
      expense_name,
      category: resolvedCategory,
      amount: Number(amount.toFixed(2)),
      payment_method: paymentMethodForTransaction(tx),
      expense_date: postedDatePacific(tx.postedAt),
      notes,
    })
  }

  rows.sort((a, b) => {
    const byDate = a.expense_date.localeCompare(b.expense_date)
    return byDate !== 0
      ? byDate
      : a.expense_name.localeCompare(b.expense_name)
  })

  return { rows, skipped, monthStart, monthEndExclusive }
}

function buildInsertValues(rows) {
  return rows
    .map((row, index) => {
      const suffix = index < rows.length - 1 ? ',' : ';'
      return `  ('${escSql(row.expense_name)}', '${escSql(row.category)}', ${row.amount.toFixed(2)}, '${escSql(row.payment_method)}', '${row.expense_date}', '${escSql(row.notes)}')${suffix}`
    })
    .join('\n')
}

function buildInsertSql(rows, { header = true, month } = {}) {
  if (rows.length === 0) {
    return '-- No Mercury expense rows to insert for this month/input'
  }

  const total = rows.reduce((sum, row) => sum + row.amount, 0)
  const lines = []

  if (header) {
    lines.push(
      '-- Mercury outgoing -> budget.expenses',
      `-- Month: ${month} (America/Los_Angeles)`,
      `-- ${rows.length} expense(s)`,
      `-- Total: $${total.toFixed(2)}`,
      '',
    )
  }

  lines.push(
    'INSERT INTO budget.expenses (expense_name, category, amount, payment_method, expense_date, notes)',
    'VALUES',
    buildInsertValues(rows),
  )

  return lines.join('\n')
}

function buildBatches(rows, month) {
  if (rows.length === 0) return []

  const batches = []
  for (let i = 0; i < rows.length; i += BATCH_SIZE) {
    const chunk = rows.slice(i, i + BATCH_SIZE)
    batches.push(buildInsertSql(chunk, { header: i === 0, month }))
  }
  return batches
}

function buildDuplicateCheckSql(monthStart, monthEndExclusive) {
  return [
    'SELECT COUNT(*) AS count, COALESCE(SUM(amount), 0) AS total',
    'FROM budget.expenses',
    'WHERE is_deleted = false',
    `  AND payment_method IN (${PAYMENT_METHODS_SQL})`,
    "  AND notes LIKE 'Mercury tracking: %'",
    `  AND expense_date >= '${monthStart}'`,
    `  AND expense_date < '${monthEndExclusive}';`,
  ].join('\n')
}

function buildTrackingCheckSql(trackingIds) {
  if (trackingIds.length === 0) return null
  const likes = trackingIds
    .map((id) => `notes LIKE 'Mercury tracking: ${escSql(id)}%'`)
    .join('\n   OR ')
  return [
    'SELECT notes, amount, expense_date, expense_name, category',
    'FROM budget.expenses',
    'WHERE is_deleted = false',
    `  AND (${likes});`,
  ].join('\n')
}

function buildCategoryVerifySql(monthStart, monthEndExclusive) {
  return [
    'SELECT category, COUNT(*) AS count, ROUND(SUM(amount)::numeric, 2) AS total',
    'FROM budget.expenses',
    'WHERE is_deleted = false',
    `  AND payment_method IN (${PAYMENT_METHODS_SQL})`,
    "  AND notes LIKE 'Mercury tracking: %'",
    `  AND expense_date >= '${monthStart}'`,
    `  AND expense_date < '${monthEndExclusive}'`,
    'GROUP BY category',
    'ORDER BY total DESC;',
  ].join('\n')
}

function main() {
  const args = parseArgs(process.argv.slice(2))
  const inputPath = path.resolve(args.inputPath)

  if (!fs.existsSync(inputPath)) {
    console.error(`Input not found: ${inputPath}`)
    process.exit(1)
  }

  const transactions = parseMercuryJson(inputPath)
  const { rows, skipped, monthStart, monthEndExclusive } = filterTransactions(
    transactions,
    args.month,
    { autoCategorize: args.autoCategorize, category: args.category },
  )
  const total = rows.reduce((sum, row) => sum + row.amount, 0)
  const categorySummary = summarizeByCategory(rows)
  const sql = buildInsertSql(rows, { month: args.month })
  const batches = buildBatches(rows, args.month)
  const duplicateCheckSql = buildDuplicateCheckSql(monthStart, monthEndExclusive)
  const trackingIds = rows.map((row) => row.mercury_tracking).filter(Boolean)
  const trackingCheckSql = buildTrackingCheckSql(trackingIds)
  const categoryVerifySql = buildCategoryVerifySql(monthStart, monthEndExclusive)

  if (args.json) {
    const payload = {
      sourceInput: inputPath,
      month: args.month,
      monthStart,
      monthEndExclusive,
      timezone: PACIFIC_TZ,
      count: rows.length,
      total: Number(total.toFixed(2)),
      payment_methods: [...new Set(rows.map((row) => row.payment_method))],
      autoCategorize: args.autoCategorize,
      fallbackCategory: args.autoCategorize ? null : args.category,
      categorySummary,
      rows,
      skipped,
      sql,
      batches,
      duplicateCheckSql,
      trackingCheckSql,
      categoryVerifySql,
      verifySql: duplicateCheckSql,
    }
    console.log(JSON.stringify(payload, null, 2))
    return
  }

  if (args.dryRun) {
    console.log(`Source: ${inputPath}`)
    console.log(`Month: ${args.month} (${PACIFIC_TZ})`)
    console.log(`Expenses: ${rows.length}`)
    console.log(`Total: $${total.toFixed(2)}`)
    console.log(`Skipped: ${skipped.length}`)
    console.log('Category summary:', categorySummary)
    console.log(`Batches: ${batches.length}`)
    return
  }

  console.log(sql)
}

main()
