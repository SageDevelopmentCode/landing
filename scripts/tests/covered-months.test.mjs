/**
 * Revenue by month covered.
 * Run: node --import ./scripts/tests/ts-resolve.mjs --test scripts/tests/covered-months.test.mjs
 */
import test from 'node:test'
import assert from 'node:assert/strict'
import { revenueByCoveredMonth } from '../../app/lib/budget/covered-months.ts'

let n = 0
const pay = (payment_type, dollars, created_at, metadata = {}, extra = {}) => ({
  id: `p${n++}`, stripe_session_id: `cs_${n}`, payment_type, amount_cents: dollars * 100, intended_amount_cents: null,
  cover_fees: false, metadata, created_at, exclude_from_revenue: false, student_id: 'kid', parent_id: 'fam',
  payer_email: 'pat@example.com', ...extra,
})
const manual = (type, dollars, at, metadata, extra = {}) =>
  pay(type, dollars, at, metadata, { stripe_session_id: `check_${n}`, payer_email: null, ...extra })
const covers = (rows, emails) =>
  Object.fromEntries(revenueByCoveredMonth(rows, emails).filter((m) => m.covers).map((m) => [m.month, m.covers / 100]))

test('tuition counts in the month it covers, not the month paid', () => {
  // 7pm on Nov 30 in Austin, already December in UTC
  const [nov, dec] = revenueByCoveredMonth([pay('school_year_tuition', 1195, '2026-12-01T01:00:00Z', { selected_months: '5' })])
  assert.deepEqual([nov.month, nov.paidIn, nov.covers], ['2026-11', 119500, 0])
  assert.deepEqual([dec.month, dec.paidIn, dec.covers, dec.paidEarly], ['2026-12', 0, 119500, 119500])
})

test('a full year paid up front is split evenly, to the cent', () => {
  const rows = revenueByCoveredMonth([pay('school_year_tuition', 100, '2026-08-14T15:00:00Z', { selected_months: '1,2,3' })])
  assert.deepEqual(rows.map((m) => m.covers), [3334, 3333, 3333])
})

test('siblings can cover different months, and their split rows are not counted again', () => {
  const rows = [
    pay('school_year_tuition', 3390, '2026-10-30T15:00:00Z', {
      selected_months: '4', sibling_student_ids: 'sib', sibling_intended_cents: '219500', sibling_selected_months: '4;5',
    }),
    pay('school_year_tuition', 2195, '2026-10-30T15:00:00Z', { selected_months: '4,5', is_sibling_split: 'true' }),
  ]
  assert.deepEqual(covers(rows), { '2026-11': 1195 + 1097.5, '2026-12': 1097.5 })
})

test('sibling amounts that exceed the payment keep it in one piece', () => {
  const rows = [pay('school_year_tuition', 1195, '2026-10-30T15:00:00Z', {
    selected_months: '4', sibling_student_ids: 'sib', sibling_intended_cents: '200000', sibling_selected_months: '5',
  })]
  assert.deepEqual(covers(rows), { '2026-11': 1195 })
})

test('a supply fee stays in the month paid while its bundled tuition moves to August', () => {
  const rows = [pay('supply_fee', 2890, '2026-07-20T15:00:00Z', {
    bundle_type: 'school_year_tuition', bundle_amount_cents: '119500', bundle_month_index: '1',
    sibling_supply_student_ids: 'sib', sibling_bundle_student_ids: 'sib', sibling_bundle_amounts: '109500',
  })]
  assert.deepEqual(covers(rows), { '2026-07': 600, '2026-08': 2290 })
})

test('homeschool bundled with a supply fee counts in the months picked, not August', () => {
  const bundle = (dollars, metadata) => covers([pay('supply_fee', dollars, '2026-10-20T15:00:00Z', metadata)])
  const homeschool = { bundle_type: 'homeschool', bundle_amount_cents: '56000' }
  const picked = (...months) => JSON.stringify(months.map((week) => ({ week, days: ['mon'] })))
  // The web checkout always saves month 1, and the app saves none
  for (const bundle_month_index of ['1', '']) {
    assert.deepEqual(
      bundle(860, { ...homeschool, bundle_month_index, bundle_homeschool_week_selections_json: picked(4) }),
      { '2026-10': 300, '2026-11': 560 },
    )
  }
  const sibling = {
    sibling_supply_student_ids: 'sib', sibling_homeschool_bundle_student_ids: 'sib', sibling_homeschool_bundle_amounts: '40000',
  }
  assert.deepEqual(
    bundle(1560, { ...homeschool, ...sibling, bundle_month_index: '1', bundle_homeschool_week_selections_json: picked(4, 5) }),
    { '2026-10': 600, '2026-11': 480, '2026-12': 480 },
  )
  // A school-year child's bundled tuition stays in August when only the sibling is in homeschool
  assert.deepEqual(
    bundle(2195, {
      ...sibling, bundle_type: 'school_year_tuition', bundle_amount_cents: '119500', bundle_month_index: '1',
      bundle_homeschool_week_selections_json: picked(4),
    }),
    { '2026-08': 1195, '2026-10': 600, '2026-11': 400 },
  )
  // No readable months on record
  for (const bundle_homeschool_week_selections_json of [undefined, '', 'not json']) {
    assert.deepEqual(bundle(860, { ...homeschool, bundle_homeschool_week_selections_json }), { '2026-08': 560, '2026-10': 300 })
  }
})

test('homeschool "weeks" are months for the school year but not for summer', () => {
  assert.deepEqual(covers([
    pay('homeschool_dropin', 560, '2026-11-30T15:00:00Z', { program: 'school_year_26_27', selected_weeks: '5' }),
    pay('homeschool_dropin', 180, '2026-07-02T15:00:00Z', { program: 'summer_26', selected_weeks: '5' }),
  ]), { '2026-07': 180, '2026-12': 560 })
})

test('add-ons use their month keys or their dates', () => {
  assert.deepEqual(covers([
    pay('fun_friday_tuition', 80, '2026-11-29T15:00:00Z', { selected_months: 'dec_26' }),
    pay('fun_friday_tuition', 150, '2026-10-20T15:00:00Z', { selected_months: '', selected_fridays: '2026-10-23,2026-10-30,2026-11-06' }),
    pay('aftercare_tuition', 35, '2026-05-30T15:00:00Z', { selected_months: 'jun' }),
  ]), { '2026-06': 35, '2026-10': 100, '2026-11': 50, '2026-12': 80 })
})

test('tuition codes take their month from a nearby manual entry that adds no revenue', () => {
  assert.deepEqual(covers([
    pay('custom_tuition', 850, '2026-10-31T15:00:00Z'),
    manual('school_year_tuition', 0, '2026-10-31T16:00:00Z', { selected_months: '4' }),
  ]), { '2026-11': 850 })
  // Excluded entry, and a one-time payment known only by its email
  assert.deepEqual(covers([
    pay('one_time_payment', 480, '2026-11-29T15:00:00Z', {}, { parent_id: null, payer_email: 'Pat@Example.com' }),
    manual('homeschool_dropin', 480, '2026-11-30T16:00:00Z', { program: 'school_year_26_27', selected_weeks: '5' }, { exclude_from_revenue: true }),
  ], new Map([['pat@example.com', 'fam']])), { '2026-12': 480 })
})

test('no link to another family, an entry over a week away, or a real check', () => {
  const code = () => pay('custom_tuition', 600, '2026-11-20T15:00:00Z')
  const entry = (at, extra, dollars = 0) => manual('school_year_tuition', dollars, at, { selected_months: '5' }, extra)
  assert.deepEqual(covers([code(), entry('2026-11-20T15:00:00Z', { parent_id: 'other' })]), { '2026-11': 600 })
  assert.deepEqual(covers([code(), entry('2026-11-28T15:00:00Z')]), { '2026-11': 600 })
  assert.deepEqual(covers([code(), entry('2026-11-20T15:00:00Z', {}, 1000)]), { '2026-11': 600, '2026-12': 1000 })
  assert.equal(revenueByCoveredMonth([code()])[0].monthUnknown, 60000)
})

test('both views add up to the same total', () => {
  const rows = revenueByCoveredMonth([
    pay('school_year_tuition', 11950, '2026-08-14T15:00:00Z', { selected_months: '1,2,3,4,5,6,7,8,9,10' }),
    pay('registration_fee', 500, '2026-12-10T15:00:00Z'),
    pay('homeschool_dropin', 103, '2026-09-05T15:00:00Z', { program: 'school_year_26_27', selected_weeks: '3' }, { cover_fees: true, intended_amount_cents: 10000 }),
  ])
  const total = (key) => rows.reduce((s, m) => s + m[key], 0)
  assert.equal(total('covers'), 1255000)
  assert.equal(total('paidIn'), 1255000)
  assert.equal(rows.length, 10)
})
