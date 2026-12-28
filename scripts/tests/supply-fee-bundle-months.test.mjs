/**
 * Months saved on the primary child's supply fee bundle row.
 * Run: node --import ./scripts/tests/ts-resolve.mjs --test scripts/tests/supply-fee-bundle-months.test.mjs
 */
import test from 'node:test'
import assert from 'node:assert/strict'
import {
  buildSupplyFeeBundle, buildSupplyFeeStudentLines, bundleSelectedMonths, homeschoolBundleLabel, homeschoolBundleShortLabel,
  withHomeschoolMonths,
} from '../../app/lib/supply-fee-breakdown.ts'
import { buildMobilePaymentSplitRows } from '../../app/lib/mobile-payment-split-rows.ts'
import * as shared from '../../shared/billing/student-month-enrollment.ts'
import * as mobile from '../../apps/mobile/src/lib/student-month-enrollment.ts'

const picked = (...months) => JSON.stringify(months.map((week) => ({ week, days: ['mon'] })))

test('homeschool saves the months picked, whatever bundle month checkout sent', () => {
  for (const bundle_month_index of ['1', '', undefined]) {
    const meta = { bundle_type: 'homeschool', bundle_month_index }
    assert.equal(bundleSelectedMonths({ ...meta, bundle_homeschool_week_selections_json: picked(4) }), '4')
    assert.equal(bundleSelectedMonths({ ...meta, bundle_homeschool_week_selections_json: picked(5, 4) }), '4,5')
  }
})

test('homeschool falls back to the plain month list, then the bundle month', () => {
  const meta = { bundle_type: 'homeschool', bundle_month_index: '1' }
  for (const bundle_homeschool_week_selections_json of [undefined, '', '[]', 'not json', 'null']) {
    assert.equal(bundleSelectedMonths({ ...meta, bundle_homeschool_week_selections_json, bundle_homeschool_selected_days: '4,5' }), '4,5')
    assert.equal(bundleSelectedMonths({ ...meta, bundle_homeschool_week_selections_json }), '1')
  }
  assert.equal(bundleSelectedMonths({ bundle_type: 'homeschool', bundle_month_index: '' }), null)
})

test('school-year tuition keeps the bundle month when a sibling picked homeschool months', () => {
  assert.equal(
    bundleSelectedMonths({ bundle_type: 'school_year_tuition', bundle_month_index: '1', bundle_homeschool_week_selections_json: picked(4) }),
    '1',
  )
})

test('a November homeschool bundle marks November paid, not August', () => {
  const metadata = {
    payment_type: 'supply_fee', student_id: 'kid', parent_id: 'fam', bundle_type: 'homeschool', bundle_amount_cents: '56000',
    bundle_month_index: '1', bundle_homeschool_tier: '2day', bundle_homeschool_week_selections_json: picked(4),
  }
  const rows = buildMobilePaymentSplitRows({ id: 'pi_1', currency: 'usd', metadata })
  assert.equal(rows.length, 1)
  assert.equal(rows[0].metadata.selected_months, '4')
  for (const { buildStudentMonthEnrollment } of [shared, mobile]) {
    const paid = (month, txns) => buildStudentMonthEnrollment(txns, month).get('kid').isPaidForMonth
    const fee = { payment_type: 'supply_fee', student_id: 'kid', metadata }
    assert.deepEqual([paid(1, [fee, ...rows]), paid(4, [fee, ...rows])], [false, true])
    // Older payments with no months on record still count for the bundle month
    const old = { ...fee, metadata: { ...metadata, bundle_homeschool_week_selections_json: '' } }
    assert.deepEqual([paid(1, [old]), paid(4, [old])], [true, false])
  }
})

test('homeschool labels name the months picked, for the first child and siblings', () => {
  const meta = (json) => ({
    bundle_type: 'homeschool', bundle_amount_cents: '56000', bundle_month_index: '1', bundle_homeschool_tier: '2day',
    bundle_homeschool_week_selections_json: json,
    sibling_homeschool_bundle_student_ids: 'sib', sibling_homeschool_bundle_amounts: '52000',
  })
  for (const [id, isPrimary] of [['kid', true], ['sib', false]]) {
    assert.equal(buildSupplyFeeStudentLines(meta(picked(4)), id, isPrimary)[1].label, 'Homeschool Drop-In — November 2026')
  }
  assert.equal(homeschoolBundleLabel(meta(picked(5, 4))), 'Homeschool Drop-In — Nov, Dec')
  assert.equal(homeschoolBundleLabel(meta(picked(1))), 'Homeschool Drop-In — August 2026')
  assert.equal(homeschoolBundleLabel({ bundle_type: 'homeschool' }), 'Homeschool Drop-In')

  const months = { 1: 'Aug', 4: 'Nov', 5: 'Dec' }
  assert.equal(homeschoolBundleShortLabel(meta(picked(4, 5)), months, { mon: 'Mon' }), 'HS Drop-In (2 Days/Wk · Mon) · Nov, Dec')
  assert.equal(withHomeschoolMonths('Drop-In', [4], ' · '), 'Drop-In · November 2026')
})

test('school-year tuition is still labelled August', () => {
  const meta = {
    bundle_type: 'school_year_tuition', bundle_amount_cents: '119500', bundle_month_index: '1', bundle_homeschool_week_selections_json: picked(4),
  }
  assert.equal(buildSupplyFeeStudentLines(meta, 'kid', true)[1].label, 'August 2026 Tuition')
})

const family = [
  { id: 'kid', name: 'Kid', isPrimary: true },
  { id: 'sib1', name: 'Sib One', isPrimary: false },
  { id: 'sib2', name: 'Sib Two', isPrimary: false },
]
const siblings = {
  sibling_supply_student_ids: 'sib1,sib2', bundle_homeschool_tier: '2day', bundle_homeschool_week_selections_json: picked(4),
  sibling_homeschool_bundle_student_ids: 'sib2', sibling_homeschool_bundle_amounts: '52000',
}

test("a mixed family's amounts stay with the right child", () => {
  const meta = { ...siblings, bundle_type: 'school_year_tuition', bundle_amount_cents: '119500', bundle_month_index: '1' }
  const bundle = buildSupplyFeeBundle(meta, family)
  assert.deepEqual([bundle.tuition, bundle.homeschool, bundle.homeschoolMonths], [true, true, 'November 2026'])
  assert.deepEqual(bundle.students.map((s) => [s.name, s.supplyFee, s.tuition, s.homeschool]), [
    ['Kid', 30000, 119500, 0], ['Sib One', 30000, 0, 0], ['Sib Two', 30000, 0, 52000],
  ])
  const labels = (id, isPrimary) => buildSupplyFeeStudentLines(meta, id, isPrimary).map((l) => l.label)
  assert.deepEqual(labels('kid', true), ['Annual Supply Fee', 'August 2026 Tuition'])
  assert.deepEqual(labels('sib1', false), ['Annual Supply Fee'])
  assert.deepEqual(labels('sib2', false), ['Annual Supply Fee', 'Homeschool Drop-In — November 2026'])
  // With no months on record, the tuition month is not borrowed for homeschool
  assert.equal(buildSupplyFeeBundle({ ...meta, bundle_homeschool_week_selections_json: '' }, family).homeschoolMonths, '')
})

test('a bundle bought only for a sibling still counts, and plain supply fees have none', () => {
  const bundle = buildSupplyFeeBundle(siblings, family)
  assert.deepEqual([bundle.tuition, bundle.homeschool], [false, true])
  assert.equal(buildSupplyFeeStudentLines(siblings, 'sib2', false).length, 2)
  // Checkout saves these as empty strings when siblings have no bundle
  assert.equal(buildSupplyFeeBundle({ sibling_supply_student_ids: 'sib1', sibling_bundle_student_ids: '', sibling_bundle_amounts: '' }, family), null)
})
