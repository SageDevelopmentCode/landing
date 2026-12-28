/**
 * Expenses & Revenue v2 calculations.
 * Run: node --import ./scripts/tests/ts-resolve.mjs --test scripts/tests/money-v2.test.mjs
 */
import test from 'node:test'
import assert from 'node:assert/strict'
import {
  bridge, buildEntries, changes, dailyFlow, defaultMonth, excludedPayments, familyRows, inMonths, monthRows, planRows,
  statement, statementCsv, summarize, typicalMonthlyCost, vendorRows, weeklyFlow,
} from '../../app/lib/budget/money-v2/analyze.ts'
import { accountOf, vendorOf } from '../../app/lib/budget/money-v2/chart-of-accounts.ts'
import {
  austinDate, austinMonth, daysOfMonth, periodLabel, presetMonths, previousPeriod, shiftMonth, stepPeriod,
} from '../../app/lib/budget/money-v2/period.ts'
import { buildProfitAndLoss } from '../../app/lib/budget/profit-and-loss.ts'
import { reviewBooks } from '../../app/lib/budget/money-v2/review.ts'

let n = 0
const expense = (expense_name, category, amount, expense_date, extra = {}) => ({
  id: `e${n++}`, expense_name, category, amount, expense_date, payment_method: null, notes: null, ...extra,
})
const payment = (payment_type, dollars, created_at, extra = {}) => ({
  id: `p${n++}`, payment_type, amount_cents: dollars * 100, intended_amount_cents: null, cover_fees: false,
  metadata: null, created_at, exclude_from_revenue: false, payer_name: 'Pat', payer_email: 'pat@example.com',
  parent_id: null, ...extra,
})

const expenses = [
  expense('Rent', 'Rent', 5000, '2026-08-31'),
  expense('Zelinda Pay', 'Teacher Pay', 1000.1, '2026-09-10'),
  expense('Independence Title', 'Property Purchase', 26000, '2026-09-11'),
  expense('Owner pay', 'Owner Pay', 2000, '2026-09-12'),
  expense('August savings', 'Savings', 9000, '2026-09-13'),
  expense('Mystery', 'Brand New Category', 0.2, '2026-09-14'),
]
const payments = [
  payment('school_year_tuition', 10000, '2026-08-15T15:00:00Z'),
  // 9pm on Aug 31 in Austin, already September in UTC
  payment('supply_fee', 300, '2026-09-01T02:00:00Z'),
  payment('homeschool_dropin', 103, '2026-09-05T15:00:00Z', { cover_fees: true, intended_amount_cents: 10000 }),
  payment('summer_tuition', 999, '2026-09-05T15:00:00Z', { exclude_from_revenue: true }),
  payment('supply_fee', 999, '2026-09-05T15:00:00Z', { metadata: { is_sibling_split: 'true' } }),
]
const entries = buildEntries(expenses, payments)
const rows = monthRows(entries, '2026-10')

test('payments land on their Austin date', () => {
  assert.equal(austinDate('2026-09-01T02:00:00Z'), '2026-08-31')
  assert.equal(austinDate('2026-12-01T05:59:00Z'), '2026-11-30')
  assert.equal(austinDate('2026-12-01T06:00:00Z'), '2026-12-01')
  assert.equal(summarize(inMonths(entries, ['2026-08'])).moneyIn, 1030000)
})

test('Profit & Loss counts each payment in the same month as v2', () => {
  assert.equal(austinMonth('2026-12-01T00:31:41Z'), '2026-11')
  assert.equal(austinMonth('2026-12-01T06:00:00Z'), '2026-12')
  for (const month of ['2026-08', '2026-09', '2026-10']) {
    const pnl = buildProfitAndLoss(payments, expenses, { startMonth: month, endMonth: month })
    assert.equal(Math.round(pnl.income.subtotal * 100), summarize(inMonths(entries, [month])).moneyIn)
  }
})

test('excluded and split payments are skipped, covered fees are not counted', () => {
  assert.equal(summarize(inMonths(entries, ['2026-09'])).moneyIn, 10000)
})

test('excluded payments are listed on their own, without split rows', () => {
  const excluded = excludedPayments([
    ...payments,
    payment('supply_fee', 50, '2026-10-01T02:00:00Z', { exclude_from_revenue: true }),
    payment('supply_fee', 999, '2026-09-06T15:00:00Z', { exclude_from_revenue: true, metadata: { is_sibling_split: 'true' } }),
  ])
  assert.deepEqual(excluded.map((e) => [e.date, e.cents]), [['2026-09-30', 5000], ['2026-09-05', 99900]])
  assert.ok(excluded.every((x) => !entries.some((e) => e.id === x.id)))
})

test('sections add up, savings is not spending, unknown categories still count', () => {
  const s = summarize(entries)
  assert.equal(s.operating, 500000 + 100010 + 20)
  assert.equal(s.property, 2600000)
  assert.equal(s.owner, 200000)
  assert.equal(s.aside, 900000)
  assert.equal(s.groups.unsorted, 20)
  assert.equal(s.spent, s.operating + s.property + s.owner)
  assert.equal(s.net, s.moneyIn - s.spent)
})

test('month rows, days, weeks and the statement all add up to the summary', () => {
  for (const months of [['2026-08'], ['2026-09'], ['2026-08', '2026-09'], ['2026-08', '2026-10']]) {
    const part = inMonths(entries, months)
    const s = summarize(part)
    const total = (list, k) => list.reduce((a, r) => a + r[k], 0)
    assert.equal(total(rows.filter((r) => months.includes(r.month)), 'net'), s.net)
    for (const flow of [dailyFlow(part, months, '2026-12-31'), weeklyFlow(part, months, '2026-12-31')]) {
      assert.equal(total(flow, 'moneyIn'), s.moneyIn)
      assert.equal(total(flow, 'spent'), s.spent)
      assert.equal(flow.at(-1).running, s.net)
    }
    const st = statement(part, months)
    assert.equal(st.find((r) => r.key === 'r:net').total, s.net)
    const groups = st.filter((r) => r.level === 'group' && r.key.startsWith('group:'))
    assert.equal(total(groups, 'total'), s.spent + s.aside)
    const lines = st.filter((r) => r.level === 'line')
    assert.equal(total(lines, 'total'), s.moneyIn + s.spent + s.aside)
  }
})

test('the bridge ends at the net cash change', () => {
  const s = summarize(entries)
  const steps = bridge(s)
  assert.equal(steps.find((x) => x.id === 'operating').cents, s.operatingResult)
  assert.equal(steps.at(-1).cents, s.net)
})

test('empty months are kept and never become the default', () => {
  assert.deepEqual(rows.map((r) => r.month), ['2026-08', '2026-09', '2026-10'])
  assert.equal(rows[2].expensesMissing, true)
  assert.equal(defaultMonth(rows, '2026-10'), '2026-09')
  assert.equal(typicalMonthlyCost(rows, '2026-10'), (500000 + 100030) / 2)
  assert.deepEqual(monthRows([], '2026-10'), [])
  assert.equal(defaultMonth([], '2026-10'), '2026-10')
  assert.equal(summarize([]).net, 0)
})

test('periods: labels, presets, comparison and stepping', () => {
  const books = ['2026-03', '2026-04', '2026-05', '2026-06', '2026-07', '2026-08', '2026-09', '2026-10', '2026-11', '2026-12']
  assert.equal(shiftMonth('2026-01', -1), '2025-12')
  assert.equal(shiftMonth('2026-12', 1), '2027-01')
  assert.equal(daysOfMonth('2028-02').length, 29)
  assert.equal(periodLabel(['2026-11']), 'November 2026')
  assert.equal(periodLabel(['2026-08', '2026-09', '2026-10']), 'Aug – Oct 2026')
  assert.equal(periodLabel(['2026-08', '2026-10', '2026-11']), 'Aug, Oct & Nov 2026')
  assert.equal(periodLabel(['2026-12', '2027-01']), 'Dec 2026 – Jan 2027')
  assert.deepEqual(presetMonths('school', '2026-12', books), ['2026-08', '2026-09', '2026-10', '2026-11', '2026-12'])
  assert.deepEqual(presetMonths('school', '2027-02', [...books, '2027-01', '2027-02'])[0], '2026-08')
  assert.deepEqual(presetMonths('quarter', '2026-12', books), ['2026-10', '2026-11', '2026-12'])
  assert.deepEqual(previousPeriod(['2026-11'], books), ['2026-10'])
  assert.deepEqual(previousPeriod(['2026-08', '2026-10'], books), ['2026-05', '2026-07'])
  assert.equal(previousPeriod(['2026-03'], books), null)
  assert.equal(previousPeriod(books, books), null)
  assert.deepEqual(stepPeriod(['2026-11'], 1, books), ['2026-12'])
  assert.equal(stepPeriod(['2026-12'], 1, books), null)
})

test('changes compare both directions', () => {
  const c = changes(inMonths(entries, ['2026-09']), inMonths(entries, ['2026-08']))
  assert.equal(c[0].label, 'Property Purchase')
  assert.equal(c.find((x) => x.label === 'Rent').diff, -500000)
  assert.ok(!c.some((x) => x.label === 'Savings'))
})

test('names and accounts are tidied up', () => {
  assert.equal(vendorOf('Rent for Month of May', 'Rent'), 'Rent')
  assert.equal(vendorOf('Zelinda pay July 1-15', 'Teacher Pay'), 'Zelinda')
  assert.equal(vendorOf('H-E-B Gas', 'Fuel & Transportation'), 'H-E-B Gas')
  assert.equal(vendorOf('H-E-B Curbside', 'Supplies & Materials'), 'H-E-B')
  assert.equal(accountOf('Merucy CC'), 'Mercury card')
  assert.equal(accountOf('AMEX '), 'Amex')
  assert.equal(accountOf('Mercury ACH'), 'Mercury bank')
  assert.equal(accountOf("Julius' Capital One CC"), 'Zelle, Venmo & personal cards')
  assert.equal(accountOf(null), 'Not recorded')
})

test('recurring vendors, families and plan', () => {
  const monthly = ['2026-08', '2026-09', '2026-10'].map((m) => expense('Rent', 'Rent', 5000, `${m}-01`))
  const once = expense('Picnic tables', 'Furniture & Equipment', 580, '2026-09-02')
  const all = buildEntries([...monthly, once], payments)
  const vendors = vendorRows(all, all)
  assert.equal(vendors.find((v) => v.vendor === 'Rent').recurring, true)
  assert.equal(vendors.find((v) => v.vendor === 'Picnic tables').recurring, false)
  assert.equal(familyRows(all).length, 1)
  const plan = planRows(
    [
      { category: 'Rent', planned_amount: 5000, is_active: true },
      { category: 'Personnel', planned_amount: 100, is_active: true },
      { category: 'Savings', planned_amount: 2000, is_active: true },
      { category: 'Rent', planned_amount: 9999, is_active: false },
    ], all, 3)
  assert.deepEqual(plan[0], { category: 'Rent', planned: 1500000, actual: 1500000 })
  assert.ok(plan.some((p) => p.category === 'Owner Pay' && p.planned === 30000))
  assert.ok(!plan.some((p) => p.category === 'Savings'))
})

test('review finds the known mistakes and nothing already fixed', () => {
  const list = [
    expense('Owner Pay June 15 - 30', 'Tuition', 2000, '2026-06-30'),
    expense("Owner's Salary June 1 - 15", 'Administrative', 1000, '2026-06-12'),
    expense('Independence Title', 'Professional Services', 26000, '2026-11-03'),
    expense('Deposit', 'Rent', 5000, '2026-03-12'),
    expense('Independence Title', 'Property Purchase', 1, '2026-11-04'),
    expense('Picnic', 'Tuition', 20, '2026-11-04'),
    expense('Amazon', 'Supplies & Materials', 40, '2026-11-05'),
    expense('Amazon', 'Supplies & Materials', 40, '2026-11-05'),
  ]
  const review = reviewBooks(list, rows)
  assert.deepEqual(review.fixes.map((f) => f.to), ['Owner Pay', 'Owner Pay', 'Property Purchase', 'Security Deposit'])
  assert.deepEqual(review.unsorted.map((e) => e.expense_name), ['Picnic'])
  assert.equal(review.duplicates.length, 1)
})

test('CSV quotes commas and defuses formulas', () => {
  const sneaky = buildEntries([expense('x', '=cmd()', 5, '2026-08-01')], payments)
  const csv = statementCsv(statement(sneaky, ['2026-08']), ['2026-08'], 'Aug, 2026')
  assert.ok(csv.includes('"Aug, 2026"'))
  assert.ok(!/(^|,)=cmd/m.test(csv))
  assert.ok(csv.includes('Net cash change,10295.00'))
})
