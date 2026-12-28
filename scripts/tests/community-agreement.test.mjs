/**
 * Community Agreement versions: who counts as signed, and that the legal copy stays in step.
 * Run: node --import ./scripts/tests/ts-resolve.mjs --test scripts/tests/community-agreement.test.mjs
 */
import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import * as sigs from '../../app/types/enrollment-signatures.ts'
import { CONTRACT_2_SECTIONS } from '../../app/parent/dashboard/contractContent.ts'
import * as agreement from '../../app/parent/dashboard/communityAgreement2026.ts'

const signed = (contractId, ...ids) => Object.fromEntries(ids.map((i) => [`${contractId}-${i}`, true]))
const ORIGINAL = signed(2, 1, 2, 3, 4)
const UPDATED = signed(9, 1, 2, 3, 4, 5, 6, 7, 8)

const agreementDone = (map) => {
  const v = sigs.communityAgreementFor(map)
  return sigs.isContractComplete(map, v.contractId, v.totalSections)
}

test('families who fully signed the original stay complete on it', () => {
  assert.equal(sigs.communityAgreementFor(ORIGINAL).contractId, 2)
  assert.ok(agreementDone(ORIGINAL))
})

test('new families get the 2026-2027 version and need every section', () => {
  assert.deepEqual(sigs.communityAgreementFor({}), { contractId: 9, totalSections: 8 })
  assert.ok(!agreementDone({}))
  assert.ok(!agreementDone(signed(9, 1, 2, 3, 4, 5, 6, 7)))
  assert.ok(agreementDone(UPDATED))
})

test('a partly signed original does not count toward the new version', () => {
  const partial = signed(2, 1, 2, 3)
  assert.equal(sigs.communityAgreementFor(partial).contractId, 9)
  assert.equal(sigs.countSignedSections(partial, 9, 8), 0)
  assert.ok(!agreementDone(partial))
})

test('signing the new version replaces the original', () => {
  assert.equal(sigs.communityAgreementFor({ ...ORIGINAL, ...UPDATED }).contractId, 9)
  assert.equal(sigs.communityAgreementFor({ ...ORIGINAL, ...signed(9, 1) }).contractId, 2)
})

test('other contracts are never swapped', () => {
  assert.deepEqual(sigs.contractVersionFor(ORIGINAL, 1, 13), { contractId: 1, totalSections: 13 })
})

test('either topical policy completes the Health Form', () => {
  const done = (map) => sigs.isContractComplete(map, 3, 3)
  assert.ok(done(signed(3, 1, 2, 3)))
  assert.ok(done(signed(3, 1, 3, 6)))
  assert.ok(!done(signed(3, 1, 3)))
  assert.ok(!done(signed(3, 1, 6)))
  assert.ok(!done(signed(3, 1, 3, 4, 5)))
  assert.equal(sigs.topicalSectionFor(signed(3, 2)), 2)
  assert.equal(sigs.topicalSectionFor({}), 6)
})

test('section IDs run 1 to 8, matching what completion checks', () => {
  assert.deepEqual(
    agreement.COMMUNITY_AGREEMENT_2026_SECTIONS.map((s) => s.id),
    Array.from({ length: sigs.CONTRACT_9_TOTAL_SECTIONS }, (_, i) => i + 1),
  )
})

test('every clause of the original is still in the new version', () => {
  const lines = (s) => [...s.paragraphs, ...(s.bullets ?? []), ...(s.afterBullets ?? [])]
  const updated = new Set(agreement.COMMUNITY_AGREEMENT_2026_SECTIONS.flatMap(lines))
  for (const line of CONTRACT_2_SECTIONS.flatMap(lines)) assert.ok(updated.has(line), line)
})

test('web and mobile use the same agreement text', () => {
  const read = (p) => readFileSync(new URL(`../../${p}`, import.meta.url), 'utf8')
  assert.equal(
    read('apps/mobile/src/features/forms/content/communityAgreement2026.ts'),
    read('app/parent/dashboard/communityAgreement2026.ts'),
  )
})
