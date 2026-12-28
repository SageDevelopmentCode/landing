/**
 * 2026-2027 policies: who has to sign them, and that the legal copy stays in step.
 * Run: node --import ./scripts/tests/ts-resolve.mjs --test scripts/tests/enrollment-policies.test.mjs
 */
import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import * as sigs from '../../app/types/enrollment-signatures.ts'
import * as parent from '../../app/parent/dashboard/garden/checklist.ts'
import * as admin from '../../app/lib/enrollment-checklist.ts'
import * as text from '../../app/parent/dashboard/enrollmentPolicies2026.ts'

const signed = (contractId, n) => Object.fromEntries(Array.from({ length: n }, (_, i) => [`${contractId}-${i + 1}`, {}]))
const COMMON = { ...signed(1, 13), ...signed(3, 3), ...signed(5, 2), ...signed(6, 1), ...signed(8, 1) }
const EXISTING = { ...COMMON, ...signed(2, 4) }
const NEW = { ...COMMON, ...signed(9, 8) }
const POLICIES = { '10-1': {}, '11-1': {}, '12-1': {} }
const POLICY_IDS = [10, 11, 12]

const state = (signatures) => ({ signatures, immunizationCount: 1, feePaid: true })
const adminDone = (map) => admin.computeIsEnrollmentComplete(map, 1, true)
const without = (map, key) => Object.fromEntries(Object.entries(map).filter(([k]) => k !== key))

test('new families need all three policies', () => {
  assert.ok(!parent.requiredComplete(state(NEW)))
  assert.deepEqual(parent.remainingRequired(state(NEW)).map((i) => i.contractId), POLICY_IDS)
  const all = { ...NEW, ...POLICIES }
  assert.ok(parent.requiredComplete(state(all)))
  assert.ok(adminDone(all))
  for (const key of Object.keys(POLICIES)) {
    assert.ok(!parent.requiredComplete(state(without(all, key))), key)
    assert.ok(!adminDone(without(all, key)), key)
  }
})

test('existing families need none, and their totals do not change', () => {
  const s = state(EXISTING)
  assert.ok(parent.requiredComplete(s))
  assert.ok(adminDone(EXISTING))
  assert.equal(parent.nextRequiredItem(s), null)
  assert.equal(parent.stepsFor(s).length, 10)
  assert.equal(parent.completedCount(s), 8)
  assert.deepEqual(parent.optionalPoliciesFor(s).map((i) => i.contractId), POLICY_IDS)

  const status = admin.getChecklistCompletionStatus(EXISTING, 1, true)
  assert.equal(status.totalCount, 10)
  assert.equal(status.completedCount, 8)
  assert.equal(admin.requiredItemsFor(EXISTING).length, 8)
})

test('an existing family signing a policy changes no counts', () => {
  const s = state({ ...EXISTING, ...POLICIES })
  assert.equal(parent.completedCount(s), 8)
  assert.equal(parent.stepsFor(s).length, 10)
  assert.ok(parent.optionalPoliciesFor(s).every((i) => parent.isItemDone(i, s)))
})

test('a partly signed original agreement does not count as existing', () => {
  assert.ok(sigs.newPoliciesRequired(signed(2, 3)))
  assert.ok(sigs.newPoliciesRequired({}))
})

test('replaced wording cannot be signed again, and current forms can', () => {
  for (const section of [1, 2, 3, 4, 5]) assert.ok(sigs.isRetiredSection(2, section), `2-${section}`)
  assert.ok(sigs.isRetiredSection(3, 2))

  const current = { ...without(NEW, '3-2'), '3-6': {}, ...POLICIES, '11-2': {}, '4-1': {}, '7-1': {} }
  assert.ok(parent.requiredComplete(state(current)))
  for (const key of Object.keys(current)) {
    const [contractId, sectionId] = key.split('-').map(Number)
    assert.ok(!sigs.isRetiredSection(contractId, sectionId), key)
  }
})

test("the child's name is never required", () => {
  const all = { ...NEW, ...POLICIES }
  assert.ok(!('11-2' in all) && parent.requiredComplete(state(all)))
  assert.ok(!parent.requiredComplete(state({ ...without(all, '11-1'), '11-2': {} })))
})

test('parent and admin checklists list the same steps in the same order', () => {
  const pick = (i) => [i.id, i.title, i.required, i.contractId]
  assert.deepEqual(parent.CHECKLIST_ITEMS.map(pick), admin.ENROLLMENT_CHECKLIST_ITEMS.map(pick))
  assert.deepEqual(parent.CHECKLIST_ITEMS.map((i) => i.id), [1, 2, 11, 12, 3, 4, 5, 10, 6, 13, 7, 8, 9])
})

test('every policy step has its text', () => {
  for (const id of POLICY_IDS) {
    const item = parent.CHECKLIST_ITEMS.find((i) => i.contractId === id)
    assert.equal(text.enrollmentPolicyFor(id).title, item.title)
  }
  assert.ok(text.RISKY_PLAY_POLICY.question)
})

test('web and mobile use the same policy text', () => {
  const read = (p) => readFileSync(new URL(`../../${p}`, import.meta.url), 'utf8')
  assert.equal(
    read('apps/mobile/src/features/forms/content/enrollmentPolicies2026.ts'),
    read('app/parent/dashboard/enrollmentPolicies2026.ts'),
  )
})
