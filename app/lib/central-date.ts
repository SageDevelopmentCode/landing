/**
 * Calendar days and clock times in the school's time zone, whatever zone the
 * code runs in. The server runs in UTC, where a 6:30 PM clock-in is already
 * "tomorrow", so never build a day key there with getDate().
 * Keep in sync with apps/mobile/src/lib/central-date.ts.
 */
export const SCHOOL_TIME_ZONE = 'America/Chicago'

const dayFormat = new Intl.DateTimeFormat('en-US', {
  timeZone: SCHOOL_TIME_ZONE,
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
})

const timeFormat = new Intl.DateTimeFormat('en-US', {
  timeZone: SCHOOL_TIME_ZONE,
  hour: 'numeric',
  minute: '2-digit',
})

/** The Central calendar day of a moment, as "YYYY-MM-DD". */
export function centralDateKey(at: Date | string): string {
  const parts = dayFormat.formatToParts(typeof at === 'string' ? new Date(at) : at)
  const part = (type: string) => parts.find((p) => p.type === type)?.value ?? ''
  return `${part('year')}-${part('month')}-${part('day')}`
}

/** The Central clock time of a moment, like "6:30 PM". */
export function centralTime(at: Date | string): string {
  // Newer ICU versions put a narrow no-break space before AM/PM.
  return timeFormat.format(typeof at === 'string' ? new Date(at) : at).replace(/\s/g, ' ')
}

/** A "YYYY-MM-DD" key as a Date at local midnight, for calendar maths and weekday labels. */
export function dateFromKey(key: string): Date {
  return new Date(`${key}T00:00:00`)
}

/** Today's Central calendar day as a Date at local midnight. */
export function centralToday(): Date {
  return dateFromKey(centralDateKey(new Date()))
}

/** Moves a "YYYY-MM-DD" key by whole calendar days. */
export function addDaysToKey(key: string, days: number): string {
  const [y, m, d] = key.split('-').map(Number)
  return new Date(Date.UTC(y, m - 1, d + days)).toISOString().slice(0, 10)
}

/** The Monday on or before a "YYYY-MM-DD" key. */
export function mondayKeyOf(key: string): string {
  const day = new Date(`${key}T00:00:00Z`).getUTCDay()
  return addDaysToKey(key, day === 0 ? -6 : 1 - day)
}

const wallFormat = new Intl.DateTimeFormat('en-US', {
  timeZone: SCHOOL_TIME_ZONE,
  hour12: false,
  year: 'numeric',
  month: 'numeric',
  day: 'numeric',
  hour: 'numeric',
  minute: 'numeric',
})

/** What a Central wall clock shows at `ms`, written as if it were UTC. */
function centralWallMs(ms: number): number {
  const parts = wallFormat.formatToParts(new Date(ms))
  const part = (type: string) => Number(parts.find((p) => p.type === type)?.value)
  // Some engines write midnight as 24.
  return Date.UTC(part('year'), part('month') - 1, part('day'), part('hour') % 24, part('minute'))
}

/** The Central clock time of a moment as "HH:MM", for `<input type="time">`. */
export function centralTimeInput(iso: string): string {
  return new Date(centralWallMs(new Date(iso).getTime())).toISOString().slice(11, 16)
}

/** The moment a Central wall clock shows `time` ("HH:MM") on `dateKey`, as an ISO timestamp. */
export function centralISO(dateKey: string, time: string): string {
  const wall = new Date(`${dateKey}T${time}:00Z`).getTime()
  // Correct by the UTC offset, twice: the first guess can sit across a clock change.
  let ms = wall
  for (let i = 0; i < 2; i++) ms = wall - (centralWallMs(ms) - ms)
  return new Date(ms).toISOString()
}

/** The span of Central days `startKey` to `endKey` inclusive: `from` <= moment < `before`. */
export function centralDayRange(startKey: string, endKey: string): { from: string; before: string } {
  return { from: centralISO(startKey, '00:00'), before: centralISO(addDaysToKey(endKey, 1), '00:00') }
}
