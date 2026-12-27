/**
 * Days and times in the school's time zone.
 * Run: TZ=UTC node --import ./scripts/tests/ts-resolve.mjs --test scripts/tests/central-date.test.mjs
 */
import test from 'node:test'
import assert from 'node:assert/strict'
import * as web from '../../app/lib/central-date.ts'
import * as mobile from '../../apps/mobile/src/lib/central-date.ts'

// The mobile app can't import from app/, so it has its own copy. Both must pass.
for (const [where, copy] of Object.entries({ web, mobile })) {
  const {
    addDaysToKey,
    centralDateKey,
    centralDayRange,
    centralISO,
    centralTime,
    centralTimeInput,
    dateFromKey,
    mondayKeyOf,
  } = copy

  test(`${where}: an evening clock-in stays on the same Central day`, () => {
    // 6:30 PM CST on Dec 14 is 00:30 UTC on Dec 15.
    assert.equal(centralDateKey('2026-12-15T00:30:00Z'), '2026-12-14')
    assert.equal(centralTime('2026-12-15T00:30:00Z'), '6:30 PM')
  })

  test(`${where}: the day changes at Central midnight`, () => {
    assert.equal(centralDateKey('2026-12-15T05:59:59Z'), '2026-12-14')
    assert.equal(centralDateKey('2026-12-15T06:00:00Z'), '2026-12-15')
    assert.equal(centralTime('2026-12-15T06:00:00Z'), '12:00 AM')
  })

  test(`${where}: daylight saving time moves midnight to 05:00 UTC`, () => {
    assert.equal(centralDateKey('2026-07-01T04:59:59Z'), '2026-06-30')
    assert.equal(centralDateKey('2026-07-01T05:00:00Z'), '2026-07-01')
    // Clocks go back on Nov 1, 2026: both 1:30 AMs are Nov 1.
    assert.equal(centralDateKey('2026-11-01T06:30:00Z'), '2026-11-01')
    assert.equal(centralDateKey('2026-11-01T07:30:00Z'), '2026-11-01')
  })

  test(`${where}: accepts Postgres timestamps and Date objects`, () => {
    assert.equal(centralDateKey('2026-12-15T00:30:00+00:00'), '2026-12-14')
    assert.equal(centralDateKey(new Date('2026-12-15T00:30:00Z')), '2026-12-14')
  })

  test(`${where}: a key turns into that calendar day`, () => {
    const d = dateFromKey('2026-12-14')
    assert.deepEqual([d.getFullYear(), d.getMonth(), d.getDate(), d.getDay()], [2026, 11, 14, 1])
  })

  test(`${where}: a Central day covers midnight to midnight, in winter, summer and on clock changes`, () => {
    assert.deepEqual(centralDayRange('2026-12-14', '2026-12-14'), { from: '2026-12-14T06:00:00.000Z', before: '2026-12-15T06:00:00.000Z' })
    assert.deepEqual(centralDayRange('2026-07-01', '2026-07-01'), { from: '2026-07-01T05:00:00.000Z', before: '2026-07-02T05:00:00.000Z' })
    // 23 hours on Mar 8, 25 on Nov 1.
    assert.deepEqual(centralDayRange('2026-03-08', '2026-03-08'), { from: '2026-03-08T06:00:00.000Z', before: '2026-03-09T05:00:00.000Z' })
    assert.deepEqual(centralDayRange('2026-11-01', '2026-11-01'), { from: '2026-11-01T05:00:00.000Z', before: '2026-11-02T06:00:00.000Z' })
  })

  test(`${where}: every moment in a range has a day key inside it, and none outside`, () => {
    for (const [start, end] of [['2026-03-02', '2026-03-15'], ['2026-10-26', '2026-11-08'], ['2026-12-28', '2027-01-10']]) {
      const { from, before } = centralDayRange(start, end)
      const at = (iso, ms) => centralDateKey(new Date(new Date(iso).getTime() + ms))
      assert.equal(at(from, 0), start)
      assert.equal(at(from, -1), addDaysToKey(start, -1))
      assert.equal(at(before, -1), end)
      assert.equal(at(before, 0), addDaysToKey(end, 1))
    }
  })

  test(`${where}: an edited time goes back to the same moment`, () => {
    for (const iso of ['2026-12-15T00:30:00.000Z', '2026-07-01T04:59:00.000Z', '2026-12-15T06:00:00.000Z', '2026-11-01T19:15:00.000Z']) {
      assert.equal(centralISO(centralDateKey(iso), centralTimeInput(iso)), iso)
    }
    assert.equal(centralTimeInput('2026-12-15T00:30:00Z'), '18:30')
    assert.equal(centralTimeInput('2026-12-15T06:00:00Z'), '00:00')
    assert.equal(centralISO('2026-03-08', '09:00'), '2026-03-08T14:00:00.000Z')
  })

  test(`${where}: weeks start on Monday and cross month and year ends`, () => {
    assert.equal(mondayKeyOf('2026-12-28'), '2026-12-28')
    assert.equal(mondayKeyOf('2027-01-03'), '2026-12-28')
    assert.equal(addDaysToKey('2026-12-31', 1), '2027-01-01')
    assert.equal(addDaysToKey('2026-03-09', -7), '2026-03-02')
  })
}
