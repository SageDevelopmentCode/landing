'use client'

import { useState, useRef, useEffect } from 'react'
import { Check, ChevronLeft, ChevronRight, Calendar as CalendarIcon } from 'lucide-react'
import { getAdminAftercareForDate, getAdminFieldFridayForDate } from '@/app/actions/adminAttendance'
import type { AdminAttendanceRow, AdminFieldFridayRow, AttendanceStats } from '@/app/actions/adminAttendance'
import { SearchField, StatTiles } from '../_garden/filters'
import { StatusPill } from '../_garden/status'
import { PersonAvatar } from '../_garden/avatar'
import { IconButton } from '@/app/parent/_garden/fields'
import { btnGhostSm } from '@/app/parent/_garden/ui'
import { PROGRAM_LABELS, ProgramsShell } from './programParts'

const DAY_NAMES = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat']
const MONTH_NAMES = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']

function formatDateLabel(dateStr: string): string {
  const [y, m, d] = dateStr.split('-').map(Number)
  const date = new Date(y, m - 1, d)
  return `${DAY_NAMES[date.getDay()]}, ${MONTH_NAMES[date.getMonth()]} ${d}`
}

function getTodayWeekday(): string {
  const d = new Date()
  if (d.getDay() === 6) d.setDate(d.getDate() - 1)
  if (d.getDay() === 0) d.setDate(d.getDate() + 1)
  return toDateStr(d)
}

function getThisFriday(): string {
  const d = new Date()
  const day = d.getDay()
  if (day !== 5) {
    const daysUntilFriday = day === 6 ? 6 : 5 - day
    d.setDate(d.getDate() + daysUntilFriday)
  }
  return toDateStr(d)
}

function shiftWeekday(dateStr: string, delta: 1 | -1): string {
  const [y, mo, d] = dateStr.split('-').map(Number)
  const date = new Date(y, mo - 1, d)
  do {
    date.setDate(date.getDate() + delta)
  } while (date.getDay() === 0 || date.getDay() === 6)
  return toDateStr(date)
}

function shiftFriday(dateStr: string, delta: 1 | -1): string {
  const [y, mo, d] = dateStr.split('-').map(Number)
  const date = new Date(y, mo - 1, d)
  date.setDate(date.getDate() + delta * 7)
  return toDateStr(date)
}

function getMonthDays(year: number, month: number): (Date | null)[] {
  const firstDay = new Date(year, month, 1).getDay()
  const daysInMonth = new Date(year, month + 1, 0).getDate()
  const offset = firstDay === 0 ? 6 : firstDay - 1
  const cells: (Date | null)[] = Array(offset).fill(null)
  for (let d = 1; d <= daysInMonth; d++) cells.push(new Date(year, month, d))
  while (cells.length % 7 !== 0) cells.push(null)
  return cells
}

function toDateStr(date: Date): string {
  const y = date.getFullYear()
  const m = String(date.getMonth() + 1).padStart(2, '0')
  const d = String(date.getDate()).padStart(2, '0')
  return `${y}-${m}-${d}`
}

function fmt12h(time: string): string {
  const [h, m] = time.split(':').map(Number)
  const ampm = h >= 12 ? 'PM' : 'AM'
  const h12 = h % 12 || 12
  return `${h12}:${String(m).padStart(2, '0')} ${ampm}`
}

interface Props {
  program: 'aftercare' | 'field_friday'
  initialDate: string
  initialRows: AdminAttendanceRow[] | AdminFieldFridayRow[]
  stats: AttendanceStats
}

export function AttendanceProgramClient({ program, initialDate, initialRows, stats }: Props) {
  const isAftercare = program === 'aftercare'
  const todayRef = isAftercare ? getTodayWeekday() : getThisFriday()

  const [selectedDate, setSelectedDate] = useState(initialDate)
  const [rows, setRows] = useState<AdminAttendanceRow[] | AdminFieldFridayRow[]>(initialRows)
  const [loadingDate, setLoadingDate] = useState(false)
  const [search, setSearch] = useState('')

  const [calOpen, setCalOpen] = useState(false)
  const [calYear, setCalYear] = useState(() => Number(initialDate.split('-')[0]))
  const [calMonth, setCalMonth] = useState(() => Number(initialDate.split('-')[1]) - 1)
  const calRef = useRef<HTMLDivElement>(null)

  const isToday = selectedDate === todayRef

  useEffect(() => {
    if (!calOpen) return
    function handleOutside(e: MouseEvent) {
      if (calRef.current && !calRef.current.contains(e.target as Node)) setCalOpen(false)
    }
    document.addEventListener('mousedown', handleOutside)
    return () => document.removeEventListener('mousedown', handleOutside)
  }, [calOpen])

  async function handleDateChange(newDate: string) {
    setLoadingDate(true)
    setSelectedDate(newDate)
    if (isAftercare) {
      const data = await getAdminAftercareForDate(newDate)
      setRows(data)
    } else {
      const data = await getAdminFieldFridayForDate(newDate)
      setRows(data)
    }
    setLoadingDate(false)
  }

  const attendingCount = rows.filter((r) => r.record !== null).length
  const paidTodayCount = rows.filter((r) => r.record !== null && r.hasEnrollment).length
  const unpaidTodayCount = rows.filter((r) => r.record !== null && !r.hasEnrollment).length

  const filteredRows = search.trim()
    ? rows.filter((r) => r.name?.toLowerCase().includes(search.toLowerCase()))
    : rows

  return (
    <ProgramsShell title={PROGRAM_LABELS[program] ?? program}>
      {/* Stats row */}
      <StatTiles
        label="Attendance stats"
        tiles={[
          { value: 'enrolled', label: 'Total Enrolled', count: stats.totalEnrolled, tint: 'mint' },
          { value: 'sessions', label: 'Sessions Held', count: stats.totalSessions, tint: 'sky', hint: `${stats.avgPerSession} avg per session` },
          { value: 'attendances', label: 'Total Attendances', count: stats.totalAttendances, tint: 'lav', hint: `across all sessions` },
          { value: 'rate', label: 'Payment Rate', count: `${stats.paidRate}%`, tint: 'butter', hint: `${stats.paidAttendances} paid · ${stats.unpaidAttendances} unpaid` },
        ]}
      />

      {/* Date navigation */}
      <div className="flex flex-wrap items-center gap-2">
        <IconButton
          label={isAftercare ? 'Previous day' : 'Previous Friday'}
          onClick={() => handleDateChange(isAftercare ? shiftWeekday(selectedDate, -1) : shiftFriday(selectedDate, -1))}
          disabled={loadingDate}
        >
          <ChevronLeft className="h-5 w-5" aria-hidden="true" />
        </IconButton>

        <div className="relative" ref={calRef}>
          <button
            type="button"
            aria-haspopup="dialog"
            aria-expanded={calOpen}
            onClick={() => {
              const [y, m] = selectedDate.split('-').map(Number)
              setCalYear(y)
              setCalMonth(m - 1)
              setCalOpen((prev) => !prev)
            }}
            className="flex min-h-11 min-w-[150px] cursor-pointer items-center justify-center gap-1.5 rounded-full bg-white px-4 text-sm font-extrabold shadow-[0_3px_0_0_rgba(43,42,38,0.06)] ring-1 ring-[var(--sf-ink)]/[0.08] transition hover:bg-[var(--sf-cream)] focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-[var(--sf-sky)]"
          >
            {formatDateLabel(selectedDate)}
            {isToday && (
              <span className="ml-1 rounded-full bg-[var(--sf-mint)] px-2 py-0.5 text-xs font-bold text-[var(--sf-sage-deep)]">
                {isAftercare ? 'Today' : 'This Friday'}
              </span>
            )}
            <CalendarIcon className="ml-0.5 h-4 w-4 shrink-0 text-[var(--sf-soft)]" aria-hidden="true" />
          </button>

          {calOpen && (
            <div
              role="dialog"
              aria-label="Pick a date"
              onKeyDown={(e) => {
                if (e.key === 'Escape') {
                  e.stopPropagation()
                  setCalOpen(false)
                }
              }}
              className="absolute left-0 top-full z-50 mt-2 w-[272px] rounded-[22px] bg-white p-3 shadow-[0_18px_40px_-18px_rgba(43,42,38,0.35)] ring-1 ring-[var(--sf-ink)]/[0.08] sm:left-1/2 sm:-translate-x-1/2"
            >
              <div className="mb-2 flex items-center justify-between">
                <IconButton
                  label="Previous month"
                  onClick={() => {
                    if (calMonth === 0) { setCalMonth(11); setCalYear((y) => y - 1) }
                    else setCalMonth((m) => m - 1)
                  }}
                >
                  <ChevronLeft className="h-4 w-4" aria-hidden="true" />
                </IconButton>
                <span className="text-sm font-extrabold">
                  {MONTH_NAMES[calMonth]} {calYear}
                </span>
                <IconButton
                  label="Next month"
                  onClick={() => {
                    if (calMonth === 11) { setCalMonth(0); setCalYear((y) => y + 1) }
                    else setCalMonth((m) => m + 1)
                  }}
                >
                  <ChevronRight className="h-4 w-4" aria-hidden="true" />
                </IconButton>
              </div>

              <div className="mb-1 grid grid-cols-7" aria-hidden="true">
                {['M', 'T', 'W', 'T', 'F', 'S', 'S'].map((label, i) => {
                  const highlight = isAftercare ? i < 5 : i === 4
                  return (
                    <div
                      key={i}
                      className={`py-1 text-center text-xs font-extrabold ${highlight ? 'text-[var(--sf-sage-deep)]' : 'text-[var(--sf-soft)]/60'}`}
                    >
                      {label}
                    </div>
                  )
                })}
              </div>

              <div className="grid grid-cols-7 gap-0.5">
                {getMonthDays(calYear, calMonth).map((d, i) => {
                  if (!d) return <div key={`e-${i}`} />
                  const isWeekend = d.getDay() === 0 || d.getDay() === 6
                  const isFriday = d.getDay() === 5
                  const disabled = isAftercare ? isWeekend : !isFriday
                  const dateStr = toDateStr(d)
                  const isSel = dateStr === selectedDate
                  const isTod = dateStr === todayRef
                  return (
                    <button
                      key={dateStr}
                      type="button"
                      disabled={disabled}
                      aria-pressed={isSel}
                      aria-label={formatDateLabel(dateStr)}
                      onClick={() => { handleDateChange(dateStr); setCalOpen(false) }}
                      className={`relative flex aspect-square w-full items-center justify-center rounded-full text-xs font-bold transition focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-[var(--sf-sky)] ${
                        isSel
                          ? 'bg-[var(--sf-sage-deep)] text-white'
                          : disabled
                            ? 'cursor-not-allowed text-[var(--sf-ink)]/20'
                            : 'cursor-pointer hover:bg-[var(--sf-mint)]'
                      }`}
                    >
                      {d.getDate()}
                      {isTod && !isSel && (
                        <span className="absolute bottom-1 left-1/2 h-1 w-1 -translate-x-1/2 rounded-full bg-[var(--sf-sage-deep)]" aria-hidden="true" />
                      )}
                    </button>
                  )
                })}
              </div>
            </div>
          )}
        </div>

        <IconButton
          label={isAftercare ? 'Next day' : 'Next Friday'}
          onClick={() => handleDateChange(isAftercare ? shiftWeekday(selectedDate, 1) : shiftFriday(selectedDate, 1))}
          disabled={loadingDate}
        >
          <ChevronRight className="h-5 w-5" aria-hidden="true" />
        </IconButton>

        {!isToday && (
          <button type="button" onClick={() => handleDateChange(todayRef)} disabled={loadingDate} className={btnGhostSm}>
            {isAftercare ? 'Today' : 'This Friday'}
          </button>
        )}

        <div className="w-full sm:ml-auto sm:w-64">
          <SearchField value={search} onChange={setSearch} placeholder="Search students…" label="Search students" />
        </div>
      </div>

      {/* Today summary strip */}
      <div className="flex flex-wrap items-center gap-2 px-1">
        <p className="mr-1 text-sm font-bold text-[var(--sf-soft)]" aria-live="polite">
          {attendingCount} of {rows.length} attending today
        </p>
        {attendingCount > 0 && (
          <>
            <StatusPill tint="mint" size="xs">{paidTodayCount} paid</StatusPill>
            {unpaidTodayCount > 0 && (
              <StatusPill tint="butter" size="xs">{unpaidTodayCount} unpaid but attending</StatusPill>
            )}
          </>
        )}
      </div>

      {/* Student rows */}
      <div className="overflow-hidden rounded-[24px] bg-white shadow-[0_4px_0_0_rgba(43,42,38,0.06)] ring-1 ring-[var(--sf-ink)]/[0.06]" aria-busy={loadingDate || undefined}>
        {/* Skeleton */}
        {loadingDate && (
          <ul className="divide-y divide-[var(--sf-ink)]/[0.06]" aria-label="Loading">
            {Array.from({ length: 5 }).map((_, i) => (
              <li key={i} className="flex items-center gap-3 px-4 py-3.5 sm:px-5">
                <div className="h-8 w-8 shrink-0 animate-pulse rounded-full bg-[var(--sf-ink)]/[0.08]" />
                <div className="flex-1 space-y-1.5">
                  <div className="h-4 w-32 animate-pulse rounded-full bg-[var(--sf-ink)]/[0.08]" />
                  <div className="h-3 w-20 animate-pulse rounded-full bg-[var(--sf-ink)]/[0.06]" />
                </div>
                <div className="h-6 w-16 animate-pulse rounded-full bg-[var(--sf-ink)]/[0.08]" />
              </li>
            ))}
          </ul>
        )}

        {/* Empty */}
        {!loadingDate && filteredRows.length === 0 && (
          <p className="px-5 py-12 text-center text-sm font-semibold text-[var(--sf-soft)]">
            {search.trim() ? `No students match "${search}".` : 'No enrolled students found.'}
          </p>
        )}

        {/* Rows */}
        {!loadingDate && filteredRows.length > 0 && (
          <ul className="divide-y divide-[var(--sf-ink)]/[0.06]" aria-label="Students">
            {filteredRows.map((row) => {
              const isChecked = row.record !== null
              const pickupTime = isAftercare ? (row as AdminAttendanceRow).record?.pickup_time : undefined

              return (
                <li key={row.student_id} className="flex items-center gap-3 px-4 py-3 sm:px-5">
                  <PersonAvatar id={row.student_id} name={row.name ?? '?'} src={row.profile_image_url} />

                  {/* Name + grade */}
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-extrabold">{row.name ?? '—'}</p>
                    {row.grade && <p className="truncate text-xs font-semibold text-[var(--sf-soft)]">{row.grade}</p>}
                  </div>

                  {/* Badges */}
                  <div className="flex shrink-0 flex-wrap items-center justify-end gap-1.5 sm:gap-2">
                    {isAftercare && pickupTime && (
                      <StatusPill tint="sky" size="xs" className="whitespace-nowrap">{fmt12h(pickupTime)}</StatusPill>
                    )}

                    {row.hasEnrollment ? (
                      <StatusPill tint="mint" size="xs">Paid</StatusPill>
                    ) : isChecked ? (
                      <StatusPill tint="butter" size="xs">Unpaid</StatusPill>
                    ) : (
                      <span className="whitespace-nowrap rounded-full px-2.5 py-1 text-xs font-bold text-[var(--sf-soft)] ring-1 ring-[var(--sf-ink)]/10">
                        Not paid
                      </span>
                    )}

                    {/* Attended indicator (read-only) */}
                    <span
                      role="img"
                      aria-label={isChecked ? 'Attended' : 'Not attended'}
                      className={`flex h-6 w-6 items-center justify-center rounded-full border-2 ${
                        isChecked ? 'border-[var(--sf-sage-deep)] bg-[var(--sf-sage-deep)] text-white' : 'border-[var(--sf-ink)]/15'
                      }`}
                    >
                      {isChecked && <Check className="h-3.5 w-3.5" strokeWidth={3} aria-hidden="true" />}
                    </span>
                  </div>
                </li>
              )
            })}
          </ul>
        )}
      </div>
    </ProgramsShell>
  )
}
