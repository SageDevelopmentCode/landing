'use client'

import { useId, useState, useTransition, useMemo, type KeyboardEvent, type ReactNode } from 'react'
import { useRouter } from 'next/navigation'
import { Search, Check, ChevronDown, CheckCircle2 } from 'lucide-react'
import { createManualPayment, createManualSchoolYearPayment } from '@/app/actions/createManualPayment'
import {
  SCHOOL_YEAR_FUN_FRIDAY_MONTHS,
  FUN_FRIDAY_DROPIN_CENTS,
  FUN_FRIDAY_MONTHLY_CENTS,
  FUN_FRIDAY_SESSION_MONTHLY_CENTS,
  schoolYearFunFridayMonthCents,
  SCHOOL_YEAR_MONTHS as SHARED_SCHOOL_YEAR_MONTHS,
  HOMESCHOOL_TIERS,
  getGradeTier as sharedGetGradeTier,
  type HomeschoolTier,
} from '@/shared/billing/school-year'
import { StatusPill } from '../_garden/status'
import { PersonAvatar } from '../_garden/avatar'
import { useNotify } from '../_garden/feedback'
import { SectionCard, TextField, inputCls } from '@/app/parent/_garden/fields'
import { PillTabs, Segmented } from '@/app/parent/_garden/tabs'
import { Spinner, btnSheetPrimary, cardBase } from '@/app/parent/_garden/ui'
import type { EnrolledStudentOption, ExistingPayments, StudentProgram } from './page'

type FunFridayMonth = {
  key: string
  label: string
  shortLabel: string
  fridays: { label: string; date: string }[]
}

// ── Program data ──────────────────────────────────────────────────────────────

const SUMMER_WEEKS = [
  { week: 1, dates: 'May 26–28', days: ['tue', 'wed', 'thu'] },
  { week: 2, dates: 'Jun 1–4' },
  { week: 3, dates: 'Jun 8–11' },
  { week: 4, dates: 'Jun 15–18' },
  { week: 5, dates: 'Jun 22–25' },
  { week: 6, dates: 'Jun 29–Jul 2' },
  { week: 7, dates: 'Jul 6–9' },
  { week: 8, dates: 'Jul 13–16' },
  { week: 9, dates: 'Jul 20–23' },
  { week: 10, dates: 'Jul 27–30' },
  { week: 11, dates: 'Aug 3–6' },
  { week: 12, dates: 'Aug 10–13' },
]

const AFTERCARE_MONTHS = [
  {
    key: 'may', label: 'May 2026', shortLabel: 'May',
    days: [
      { label: 'Mon May 26', date: '2026-05-26' },
      { label: 'Tue May 27', date: '2026-05-27' },
      { label: 'Wed May 28', date: '2026-05-28' },
      { label: 'Thu May 29', date: '2026-05-29' },
    ],
  },
  {
    key: 'jun', label: 'June 2026', shortLabel: 'Jun',
    days: [
      { label: 'Mon Jun 1', date: '2026-06-01' },
      { label: 'Tue Jun 2', date: '2026-06-02' },
      { label: 'Wed Jun 3', date: '2026-06-03' },
      { label: 'Thu Jun 4', date: '2026-06-04' },
      { label: 'Mon Jun 8', date: '2026-06-08' },
      { label: 'Tue Jun 9', date: '2026-06-09' },
      { label: 'Wed Jun 10', date: '2026-06-10' },
      { label: 'Thu Jun 11', date: '2026-06-11' },
      { label: 'Mon Jun 15', date: '2026-06-15' },
      { label: 'Tue Jun 16', date: '2026-06-16' },
      { label: 'Wed Jun 17', date: '2026-06-17' },
      { label: 'Thu Jun 18', date: '2026-06-18' },
      { label: 'Mon Jun 22', date: '2026-06-22' },
      { label: 'Tue Jun 23', date: '2026-06-23' },
      { label: 'Wed Jun 24', date: '2026-06-24' },
      { label: 'Thu Jun 25', date: '2026-06-25' },
      { label: 'Mon Jun 29', date: '2026-06-29' },
      { label: 'Tue Jun 30', date: '2026-06-30' },
    ],
  },
  {
    key: 'jul', label: 'July 2026', shortLabel: 'Jul',
    days: [
      { label: 'Wed Jul 1', date: '2026-07-01' },
      { label: 'Thu Jul 2', date: '2026-07-02' },
      { label: 'Mon Jul 6', date: '2026-07-06' },
      { label: 'Tue Jul 7', date: '2026-07-07' },
      { label: 'Wed Jul 8', date: '2026-07-08' },
      { label: 'Thu Jul 9', date: '2026-07-09' },
      { label: 'Mon Jul 13', date: '2026-07-13' },
      { label: 'Tue Jul 14', date: '2026-07-14' },
      { label: 'Wed Jul 15', date: '2026-07-15' },
      { label: 'Thu Jul 16', date: '2026-07-16' },
      { label: 'Mon Jul 20', date: '2026-07-20' },
      { label: 'Tue Jul 21', date: '2026-07-21' },
      { label: 'Wed Jul 22', date: '2026-07-22' },
      { label: 'Thu Jul 23', date: '2026-07-23' },
      { label: 'Mon Jul 27', date: '2026-07-27' },
      { label: 'Tue Jul 28', date: '2026-07-28' },
      { label: 'Wed Jul 29', date: '2026-07-29' },
      { label: 'Thu Jul 30', date: '2026-07-30' },
    ],
  },
  {
    key: 'aug', label: 'August 2026', shortLabel: 'Aug',
    days: [
      { label: 'Mon Aug 3', date: '2026-08-03' },
      { label: 'Tue Aug 4', date: '2026-08-04' },
      { label: 'Wed Aug 5', date: '2026-08-05' },
      { label: 'Thu Aug 6', date: '2026-08-06' },
      { label: 'Mon Aug 10', date: '2026-08-10' },
      { label: 'Tue Aug 11', date: '2026-08-11' },
      { label: 'Wed Aug 12', date: '2026-08-12' },
      { label: 'Thu Aug 13', date: '2026-08-13' },
    ],
  },
]

const FUN_FRIDAY_MONTHS = [
  { key: 'may', label: 'May 2026', shortLabel: 'May', fridays: [{ label: 'Fri May 29', date: '2026-05-29' }] },
  {
    key: 'jun', label: 'June 2026', shortLabel: 'Jun',
    fridays: [
      { label: 'Fri Jun 5', date: '2026-06-05' },
      { label: 'Fri Jun 12', date: '2026-06-12' },
      { label: 'Fri Jun 19', date: '2026-06-19' },
      { label: 'Fri Jun 26', date: '2026-06-26' },
    ],
  },
  {
    key: 'jul', label: 'July 2026', shortLabel: 'Jul',
    fridays: [
      { label: 'Fri Jul 3', date: '2026-07-03' },
      { label: 'Fri Jul 10', date: '2026-07-10' },
      { label: 'Fri Jul 17', date: '2026-07-17' },
      { label: 'Fri Jul 24', date: '2026-07-24' },
      { label: 'Fri Jul 31', date: '2026-07-31' },
    ],
  },
  { key: 'aug', label: 'August 2026', shortLabel: 'Aug', fridays: [{ label: 'Fri Aug 7', date: '2026-08-07' }, { label: 'Fri Aug 14', date: '2026-08-14' }] },
] satisfies FunFridayMonth[]

const SCHOOL_YEAR_FUN_FRIDAY_MONTHS_MAPPED: FunFridayMonth[] = SCHOOL_YEAR_FUN_FRIDAY_MONTHS.map((m) => ({
  ...m,
  shortLabel: m.label.split(' ')[0].slice(0, 3),
}))

const ALL_FUN_FRIDAY_MONTHS: FunFridayMonth[] = [
  ...FUN_FRIDAY_MONTHS,
  ...SCHOOL_YEAR_FUN_FRIDAY_MONTHS_MAPPED,
]

const WEEKDAYS = [
  { key: 'mon', label: 'Mon' },
  { key: 'tue', label: 'Tue' },
  { key: 'wed', label: 'Wed' },
  { key: 'thu', label: 'Thu' },
]

const SCHOOL_YEAR_MONTHS = SHARED_SCHOOL_YEAR_MONTHS

type DropInProgramKey = 'summer_26' | 'school_year_26_27'

function deriveHomeschoolTier(dayCount: number): HomeschoolTier {
  if (dayCount <= 1) return 'dropin'
  if (dayCount === 2) return '2day'
  return '3day'
}

function weekdayKeysInSchoolYearMonth(monthIndex: number): string[] {
  const monthOffsets: [number, number][] = [
    [2026, 7], [2026, 8], [2026, 9], [2026, 10], [2026, 11],
    [2027, 0], [2027, 1], [2027, 2], [2027, 3], [2027, 4],
  ]
  const [year, month] = monthOffsets[monthIndex - 1]
  const seen = new Set<string>()
  const date = new Date(year, month, 1)
  while (date.getMonth() === month) {
    const dow = date.getDay()
    if (dow >= 1 && dow <= 4) {
      seen.add(['', 'mon', 'tue', 'wed', 'thu'][dow])
    }
    date.setDate(date.getDate() + 1)
  }
  return WEEKDAYS.map((d) => d.key).filter((k) => seen.has(k))
}

const SUPPLY_FEE_CENTS = 30000
const PRIMARY_TUITION_CENTS = 119500
const UPPER_TUITION_CENTS = 109500

// ── Helpers ───────────────────────────────────────────────────────────────────

function getGradeTier(grade: string | null): 'primary' | 'upper' {
  return sharedGetGradeTier(grade)
}

function formatCents(cents: number): string {
  return (cents / 100).toLocaleString('en-US', { style: 'currency', currency: 'USD' })
}

function summerFunFridayMonthCents(month: FunFridayMonth): number {
  return month.fridays.length >= 4
    ? FUN_FRIDAY_MONTHLY_CENTS
    : month.fridays.length * FUN_FRIDAY_SESSION_MONTHLY_CENTS
}

function findFunFridayMonth(key: string): FunFridayMonth | undefined {
  return ALL_FUN_FRIDAY_MONTHS.find((m) => m.key === key)
}

function estimateFunFridayTotalCents(
  months: FunFridayMonth[],
  selectedMonths: Set<string>,
  selectedFridays: Set<string>,
  isSchoolYear: boolean,
): number {
  const monthTotal = months
    .filter((m) => selectedMonths.has(m.key))
    .reduce(
      (sum, m) =>
        sum +
        (isSchoolYear
          ? schoolYearFunFridayMonthCents(m)
          : summerFunFridayMonthCents(m)),
      0,
    )
  const fridayTotal = selectedFridays.size * FUN_FRIDAY_DROPIN_CENTS
  return monthTotal + fridayTotal
}


// ── Sub-components ────────────────────────────────────────────────────────────

const hintCls = 'text-xs font-bold text-[var(--sf-soft)]'

function PaidChip() {
  return (
    <StatusPill tint="mint" size="xs" className="shrink-0">
      <span className="inline-flex items-center gap-1">
        <CheckCircle2 className="h-3 w-3 shrink-0" aria-hidden="true" />
        Paid
      </span>
    </StatusPill>
  )
}

/** The square tick drawn inside a selectable row. */
function CheckMark({ checked }: { checked: boolean }) {
  return (
    <span
      aria-hidden="true"
      className={`flex h-5 w-5 shrink-0 items-center justify-center rounded-md ring-2 transition-colors ${
        checked ? 'bg-[var(--sf-sage)] ring-[var(--sf-sage)]' : 'bg-white ring-[var(--sf-ink)]/20'
      }`}
    >
      {checked && <Check className="h-3 w-3 text-white" strokeWidth={3} />}
    </span>
  )
}

/**
 * One period that can be marked paid: the whole row is the checkbox.
 * Paid periods show a tick and a Paid chip and can't be toggled.
 */
function PeriodRow({
  label,
  sub,
  paid,
  checked,
  onToggle,
  compact,
}: {
  label: ReactNode
  sub?: ReactNode
  paid: boolean
  checked: boolean
  onToggle: () => void
  compact?: boolean
}) {
  const pad = compact ? 'min-h-11 px-3 py-2' : 'min-h-12 px-3.5 py-2.5'
  if (paid) {
    return (
      <div className={`flex items-center gap-3 rounded-[14px] bg-[var(--sf-mint)]/45 ${pad}`}>
        <CheckCircle2 className="h-5 w-5 shrink-0 text-[var(--sf-sage-deep)]" aria-hidden="true" />
        <span className="min-w-0 flex-1">
          <span className={`block font-bold text-[var(--sf-sage-deep)] ${compact ? 'text-xs' : 'text-sm'}`}>{label}</span>
          {sub ? <span className="block text-xs font-semibold text-[var(--sf-soft)]">{sub}</span> : null}
        </span>
        {!compact && <PaidChip />}
        {compact && <span className="sr-only">· paid</span>}
      </div>
    )
  }
  return (
    <button
      type="button"
      role="checkbox"
      aria-checked={checked}
      onClick={onToggle}
      className={`flex w-full items-center gap-3 rounded-[14px] text-left ring-2 transition-colors focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-[var(--sf-sky)] cursor-pointer ${pad} ${
        checked
          ? 'bg-[var(--sf-butter)]/55 ring-[var(--sf-sage)]/50'
          : 'bg-white ring-[var(--sf-ink)]/[0.08] hover:ring-[var(--sf-ink)]/20'
      }`}
    >
      <CheckMark checked={checked} />
      <span className="min-w-0 flex-1">
        <span className={`block font-bold text-[var(--sf-ink)] ${compact ? 'text-xs' : 'text-sm'}`}>{label}</span>
        {sub ? <span className="block text-xs font-semibold text-[var(--sf-soft)]">{sub}</span> : null}
      </span>
    </button>
  )
}

/** A month (or season, tier) chip: pressed = the one being viewed / chosen. */
function MonthChip({
  label,
  active,
  paid,
  selected,
  onClick,
}: {
  label: string
  active: boolean
  paid?: boolean
  selected?: boolean
  onClick: () => void
}) {
  const tone = active
    ? 'bg-[var(--sf-ink)] text-white ring-[var(--sf-ink)]'
    : paid
    ? 'bg-[var(--sf-mint)] text-[var(--sf-sage-deep)] ring-transparent'
    : selected
    ? 'bg-[var(--sf-butter)] text-[var(--sf-ink)] ring-[var(--sf-sage)]/40'
    : 'bg-white text-[var(--sf-soft)] ring-[var(--sf-ink)]/10 hover:ring-[var(--sf-ink)]/25'
  return (
    <button
      type="button"
      aria-pressed={active}
      onClick={onClick}
      className={`inline-flex min-h-10 items-center gap-1.5 rounded-full px-4 text-sm font-extrabold ring-2 transition-colors focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-[var(--sf-sky)] cursor-pointer ${tone}`}
    >
      {label}
      {paid && <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />}
      {paid && <span className="sr-only">(paid)</span>}
      {!paid && selected && !active && <span className="sr-only">(selected)</span>}
    </button>
  )
}

/** Small outline toggle, e.g. "Select all" / "Mark entire month". */
function MiniToggle({ on, onClick, children }: { on?: boolean; onClick: () => void; children: ReactNode }) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={on}
      className={`inline-flex min-h-9 shrink-0 items-center gap-1 rounded-full px-3 text-xs font-extrabold ring-2 transition-colors focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-[var(--sf-sky)] cursor-pointer ${
        on
          ? 'bg-[var(--sf-mint)] text-[var(--sf-sage-deep)] ring-[var(--sf-sage)]/40'
          : 'bg-white text-[var(--sf-sage-deep)] ring-[var(--sf-sage)]/40 hover:bg-[var(--sf-mint)]/40'
      }`}
    >
      {children}
    </button>
  )
}

/** Weekday toggle (Mon–Thu) inside a homeschool week or month. */
function DayToggle({
  label,
  paid,
  selected,
  onClick,
}: {
  label: string
  paid: boolean
  selected: boolean
  onClick: () => void
}) {
  return (
    <button
      type="button"
      disabled={paid}
      aria-pressed={paid || selected}
      onClick={onClick}
      className={`min-h-10 flex-1 rounded-[12px] text-xs font-extrabold ring-2 transition-colors focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-[var(--sf-sky)] ${
        paid
          ? 'cursor-not-allowed bg-[var(--sf-sage)]/80 text-white ring-transparent'
          : selected
          ? 'cursor-pointer bg-[var(--sf-ink)] text-white ring-[var(--sf-ink)]'
          : 'cursor-pointer bg-white text-[var(--sf-soft)] ring-[var(--sf-ink)]/10 hover:ring-[var(--sf-ink)]/25'
      }`}
    >
      {label}
      {paid && <span className="sr-only"> (paid)</span>}
    </button>
  )
}

function MonthPanel({ title, action, children }: { title: string; action?: ReactNode; children: ReactNode }) {
  return (
    <div className="flex flex-col gap-3 rounded-[20px] bg-[var(--sf-cream)] p-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="text-sm font-extrabold text-[var(--sf-ink)]">{title}</span>
        {action}
      </div>
      {children}
    </div>
  )
}

function TotalBox({ children, hint }: { children: ReactNode; hint?: ReactNode }) {
  return (
    <div role="status" className="rounded-[18px] bg-[var(--sf-butter)]/60 px-4 py-3 text-sm">
      <span className="font-extrabold text-[var(--sf-ink)]">{children}</span>
      {hint ? <p className="mt-1 text-xs font-semibold text-[var(--sf-soft)]">{hint}</p> : null}
    </div>
  )
}

/** Dollar input with a "$" prefix. */
function MoneyInput({
  label,
  value,
  onChange,
  placeholder,
}: {
  label: ReactNode
  value: string
  onChange: (v: string) => void
  placeholder: string
}) {
  const id = useId()
  return (
    <div className="min-w-0">
      <label htmlFor={id} className="mb-1.5 block text-sm font-extrabold text-[var(--sf-ink)]">
        {label}
      </label>
      <div className="relative">
        <span className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-[15px] font-bold text-[var(--sf-soft)]" aria-hidden="true">
          $
        </span>
        <input
          id={id}
          type="number"
          inputMode="decimal"
          min="0"
          step="0.01"
          placeholder={placeholder}
          value={value}
          onChange={(e) => onChange(e.target.value)}
          className={`${inputCls} !pl-8`}
        />
      </div>
    </div>
  )
}

// ── Summer Picker ─────────────────────────────────────────────────────────────

function SummerPicker({
  paidWeeks,
  selectedWeeks,
  onToggle,
}: {
  paidWeeks: number[]
  selectedWeeks: Set<number>
  onToggle: (week: number) => void
}) {
  const paidSet = new Set(paidWeeks)
  const allUnpaidSelected = SUMMER_WEEKS.filter((w) => !paidSet.has(w.week)).every((w) => selectedWeeks.has(w.week))

  function toggleAll() {
    const unpaid = SUMMER_WEEKS.filter((w) => !paidSet.has(w.week)).map((w) => w.week)
    if (allUnpaidSelected) {
      unpaid.forEach((w) => selectedWeeks.has(w) && onToggle(w))
    } else {
      unpaid.forEach((w) => !selectedWeeks.has(w) && onToggle(w))
    }
  }

  return (
    <div className="flex flex-col gap-2">
      <div className="mb-1 flex items-center justify-between gap-3">
        <span className={hintCls}>Select weeks to mark as paid</span>
        <MiniToggle onClick={toggleAll}>{allUnpaidSelected ? 'Deselect all' : 'Select all'}</MiniToggle>
      </div>
      <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
        {SUMMER_WEEKS.map((w) => (
          <PeriodRow
            key={w.week}
            label={`Week ${w.week}`}
            sub={w.dates}
            paid={paidSet.has(w.week)}
            checked={selectedWeeks.has(w.week)}
            onToggle={() => onToggle(w.week)}
          />
        ))}
      </div>
    </div>
  )
}

// ── Aftercare Picker ──────────────────────────────────────────────────────────

function AftercarePicker({
  paidMonths,
  paidDays,
  selectedMonths,
  selectedDays,
  onToggleMonth,
  onToggleDay,
}: {
  paidMonths: string[]
  paidDays: string[]
  selectedMonths: Set<string>
  selectedDays: Set<string>
  onToggleMonth: (key: string) => void
  onToggleDay: (date: string) => void
}) {
  const [activeMonthKey, setActiveMonthKey] = useState(AFTERCARE_MONTHS[0].key)
  const paidMonthSet = new Set(paidMonths)
  const paidDaySet = new Set(paidDays)
  const activeMonth = AFTERCARE_MONTHS.find((m) => m.key === activeMonthKey)!

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap gap-2" role="group" aria-label="Month">
        {AFTERCARE_MONTHS.map((m) => (
          <MonthChip
            key={m.key}
            label={m.shortLabel}
            active={m.key === activeMonthKey}
            paid={paidMonthSet.has(m.key)}
            selected={selectedMonths.has(m.key)}
            onClick={() => setActiveMonthKey(m.key)}
          />
        ))}
      </div>

      <MonthPanel
        title={activeMonth.label}
        action={
          paidMonthSet.has(activeMonthKey) ? (
            <PaidChip />
          ) : (
            <MiniToggle on={selectedMonths.has(activeMonthKey)} onClick={() => onToggleMonth(activeMonthKey)}>
              {selectedMonths.has(activeMonthKey) ? <><Check className="h-3 w-3" aria-hidden="true" /> Entire month selected</> : 'Mark entire month'}
            </MiniToggle>
          )
        }
      >
        {!paidMonthSet.has(activeMonthKey) && !selectedMonths.has(activeMonthKey) && (
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
            {activeMonth.days.map((d) => (
              <PeriodRow
                key={d.date}
                compact
                label={d.label}
                paid={paidDaySet.has(d.date)}
                checked={selectedDays.has(d.date)}
                onToggle={() => onToggleDay(d.date)}
              />
            ))}
          </div>
        )}

        {selectedMonths.has(activeMonthKey) && !paidMonthSet.has(activeMonthKey) && (
          <p className={hintCls}>
            All {activeMonth.days.length} days in {activeMonth.shortLabel} will be marked paid.
          </p>
        )}
      </MonthPanel>
    </div>
  )
}

// ── Fun Friday Picker ─────────────────────────────────────────────────────────

function FunFridayPicker({
  season,
  onSeasonChange,
  paidMonths,
  paidFridays,
  selectedMonths,
  selectedFridays,
  onToggleMonth,
  onToggleFriday,
}: {
  season: 'summer' | 'school_year'
  onSeasonChange: (season: 'summer' | 'school_year') => void
  paidMonths: string[]
  paidFridays: string[]
  selectedMonths: Set<string>
  selectedFridays: Set<string>
  onToggleMonth: (key: string) => void
  onToggleFriday: (date: string) => void
}) {
  const months = season === 'summer' ? FUN_FRIDAY_MONTHS : SCHOOL_YEAR_FUN_FRIDAY_MONTHS_MAPPED
  const [activeMonthKey, setActiveMonthKey] = useState(months[0].key)
  const paidMonthSet = new Set(paidMonths)
  const paidFridaySet = new Set(paidFridays)
  const activeMonth = months.find((m) => m.key === activeMonthKey) ?? months[0]

  const estimatedTotal = estimateFunFridayTotalCents(
    months,
    selectedMonths,
    selectedFridays,
    season === 'school_year',
  )

  function handleSeasonChange(next: 'summer' | 'school_year') {
    onSeasonChange(next)
    const nextMonths = next === 'summer' ? FUN_FRIDAY_MONTHS : SCHOOL_YEAR_FUN_FRIDAY_MONTHS_MAPPED
    setActiveMonthKey(nextMonths[0].key)
  }

  return (
    <div className="flex flex-col gap-4">
      <Segmented
        label="Season"
        value={season}
        onChange={handleSeasonChange}
        options={[
          { value: 'summer', label: 'Summer 2026' },
          { value: 'school_year', label: 'School Year 26–27' },
        ]}
        className="self-start"
      />

      <div className="flex flex-wrap gap-2" role="group" aria-label="Month">
        {months.map((m) => (
          <MonthChip
            key={m.key}
            label={m.shortLabel}
            active={m.key === activeMonthKey}
            paid={paidMonthSet.has(m.key)}
            selected={selectedMonths.has(m.key)}
            onClick={() => setActiveMonthKey(m.key)}
          />
        ))}
      </div>

      <MonthPanel
        title={activeMonth.label}
        action={
          paidMonthSet.has(activeMonthKey) ? (
            <PaidChip />
          ) : activeMonth.fridays.length > 1 ? (
            <MiniToggle on={selectedMonths.has(activeMonthKey)} onClick={() => onToggleMonth(activeMonthKey)}>
              {selectedMonths.has(activeMonthKey) ? <><Check className="h-3 w-3" aria-hidden="true" /> Entire month selected</> : 'Mark entire month'}
            </MiniToggle>
          ) : null
        }
      >
        {!paidMonthSet.has(activeMonthKey) && !selectedMonths.has(activeMonthKey) && (
          <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
            {activeMonth.fridays.map((d) => (
              <PeriodRow
                key={d.date}
                compact
                label={d.label}
                paid={paidFridaySet.has(d.date)}
                checked={selectedFridays.has(d.date)}
                onToggle={() => onToggleFriday(d.date)}
              />
            ))}
          </div>
        )}

        {selectedMonths.has(activeMonthKey) && !paidMonthSet.has(activeMonthKey) && (
          <p className={hintCls}>
            All {activeMonth.fridays.length} Friday{activeMonth.fridays.length !== 1 ? 's' : ''} in {activeMonth.shortLabel} will be marked paid.
          </p>
        )}
      </MonthPanel>

      {estimatedTotal > 0 && (
        <TotalBox hint="Override with the optional Amount field below if needed.">
          Estimated total: {formatCents(estimatedTotal)}
        </TotalBox>
      )}
    </div>
  )
}

// ── Homeschool Picker ─────────────────────────────────────────────────────────

function DayGroup({
  title,
  sub,
  allPaid,
  children,
}: {
  title: string
  sub?: string
  allPaid: boolean
  children: ReactNode
}) {
  return (
    <div
      role="group"
      aria-label={sub ? `${title}, ${sub}` : title}
      className={`rounded-[16px] px-3.5 py-3 ring-1 ${allPaid ? 'bg-[var(--sf-mint)]/45 ring-transparent' : 'bg-white ring-[var(--sf-ink)]/[0.08]'}`}
    >
      <div className="mb-2 flex items-center gap-3">
        <span className="flex-1 text-sm font-extrabold text-[var(--sf-ink)]">{title}</span>
        {sub ? <span className="text-xs font-semibold text-[var(--sf-soft)]">{sub}</span> : null}
        {allPaid && <PaidChip />}
      </div>
      <div className="flex gap-2">{children}</div>
    </div>
  )
}

function HomeschoolPicker({
  paidWeekDays,
  selectedWeekDays,
  onToggleDay,
}: {
  paidWeekDays: Record<number, string[]>
  selectedWeekDays: Record<number, Set<string>>
  onToggleDay: (week: number, day: string) => void
}) {
  return (
    <div className="flex flex-col gap-2">
      <p className={`${hintCls} mb-1`}>Select which days each week to mark as paid.</p>
      <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
        {SUMMER_WEEKS.map((w) => {
          const paidDays = new Set(paidWeekDays[w.week] ?? [])
          const selectedDays = selectedWeekDays[w.week] ?? new Set()
          const allPaid = WEEKDAYS.every((d) => paidDays.has(d.key))
          return (
            <DayGroup key={w.week} title={`Week ${w.week}`} sub={w.dates} allPaid={allPaid}>
              {WEEKDAYS.map((d) => (
                <DayToggle
                  key={d.key}
                  label={d.label}
                  paid={paidDays.has(d.key)}
                  selected={selectedDays.has(d.key)}
                  onClick={() => onToggleDay(w.week, d.key)}
                />
              ))}
            </DayGroup>
          )
        })}
      </div>
    </div>
  )
}

// ── School Year Homeschool Picker ─────────────────────────────────────────────

function HomeschoolSchoolYearPicker({
  paidMonthDays,
  selectedMonthDays,
  tier,
  onToggleDay,
  onTierChange,
}: {
  paidMonthDays: Record<number, string[]>
  selectedMonthDays: Record<number, Set<string>>
  tier: HomeschoolTier
  onToggleDay: (monthIndex: number, day: string) => void
  onTierChange: (tier: HomeschoolTier) => void
}) {
  return (
    <div className="flex flex-col gap-3">
      <p className={hintCls}>Select which days each month to mark as paid.</p>
      <div>
        <span id="mp-tier-label" className="mb-1.5 block text-sm font-extrabold text-[var(--sf-ink)]">
          Schedule tier
        </span>
        <div className="flex flex-wrap gap-2" role="group" aria-labelledby="mp-tier-label">
          {HOMESCHOOL_TIERS.map((t) => (
            <MonthChip key={t.key} label={t.label} active={tier === t.key} onClick={() => onTierChange(t.key)} />
          ))}
        </div>
      </div>
      <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
        {SCHOOL_YEAR_MONTHS.map((month) => {
          const paidDays = new Set(paidMonthDays[month.index] ?? [])
          const selectedDays = selectedMonthDays[month.index] ?? new Set()
          const availableKeys = weekdayKeysInSchoolYearMonth(month.index)
          const allPaid = availableKeys.length > 0 && availableKeys.every((d) => paidDays.has(d))
          return (
            <DayGroup key={month.index} title={month.label} allPaid={allPaid}>
              {WEEKDAYS.filter((d) => availableKeys.includes(d.key)).map((d) => (
                <DayToggle
                  key={d.key}
                  label={d.label}
                  paid={paidDays.has(d.key)}
                  selected={selectedDays.has(d.key)}
                  onClick={() => onToggleDay(month.index, d.key)}
                />
              ))}
            </DayGroup>
          )
        })}
      </div>
    </div>
  )
}

// ── School Year Picker ────────────────────────────────────────────────────────

function SchoolYearPicker({
  paidSupplyFee,
  paidMonths,
  includeSupplyFee,
  selectedMonths,
  gradeTier,
  useCustomTuitionAmount,
  customTuitionDollars,
  onToggleSupplyFee,
  onToggleMonth,
  onToggleCustomTuition,
  onCustomTuitionChange,
}: {
  paidSupplyFee: boolean
  paidMonths: number[]
  includeSupplyFee: boolean
  selectedMonths: Set<number>
  gradeTier: 'primary' | 'upper'
  useCustomTuitionAmount: boolean
  customTuitionDollars: string
  onToggleSupplyFee: () => void
  onToggleMonth: (index: number) => void
  onToggleCustomTuition: () => void
  onCustomTuitionChange: (value: string) => void
}) {
  const paidMonthSet = new Set(paidMonths)
  const tuitionRate = gradeTier === 'primary' ? PRIMARY_TUITION_CENTS : UPPER_TUITION_CENTS
  const unpaidMonths = SCHOOL_YEAR_MONTHS.filter((m) => !paidMonthSet.has(m.index))
  const allUnpaidSelected = unpaidMonths.length > 0 && unpaidMonths.every((m) => selectedMonths.has(m.index))
  const defaultTuitionPart = tuitionRate * selectedMonths.size
  const customTuitionPart =
    useCustomTuitionAmount && customTuitionDollars
      ? Math.round(parseFloat(customTuitionDollars) * 100) || 0
      : defaultTuitionPart
  const tuitionPart =
    useCustomTuitionAmount && customTuitionDollars ? customTuitionPart : defaultTuitionPart

  function toggleAllMonths() {
    if (allUnpaidSelected) {
      unpaidMonths.forEach((m) => selectedMonths.has(m.index) && onToggleMonth(m.index))
    } else {
      unpaidMonths.forEach((m) => !selectedMonths.has(m.index) && onToggleMonth(m.index))
    }
  }

  const supplyPart = includeSupplyFee && !paidSupplyFee ? SUPPLY_FEE_CENTS : 0
  const totalCents = supplyPart + tuitionPart

  return (
    <div className="flex flex-col gap-5">
      {/* Supply fee */}
      <div>
        <span className={`${hintCls} mb-2 block`}>Supply Fee ({formatCents(SUPPLY_FEE_CENTS)})</span>
        {paidSupplyFee ? (
          <PeriodRow label="Supply fee paid" paid checked={false} onToggle={() => {}} />
        ) : (
          <PeriodRow label="Mark supply fee as paid" paid={false} checked={includeSupplyFee} onToggle={onToggleSupplyFee} />
        )}
      </div>

      {/* Tuition months */}
      <div>
        <div className="mb-2 flex items-center justify-between gap-3">
          <span className={hintCls}>Tuition months ({formatCents(tuitionRate)}/mo)</span>
          {unpaidMonths.length > 0 && (
            <MiniToggle onClick={toggleAllMonths}>{allUnpaidSelected ? 'Deselect all' : 'Select all unpaid'}</MiniToggle>
          )}
        </div>
        <div className="grid grid-cols-1 gap-2 min-[420px]:grid-cols-2 sm:grid-cols-3">
          {SCHOOL_YEAR_MONTHS.map((m) => (
            <PeriodRow
              key={m.index}
              label={m.short}
              sub={m.label}
              paid={paidMonthSet.has(m.index)}
              checked={selectedMonths.has(m.index)}
              onToggle={() => onToggleMonth(m.index)}
            />
          ))}
        </div>
      </div>

      {selectedMonths.size > 0 && (
        <div className="flex flex-col gap-2">
          <PeriodRow
            label="Use custom tuition amount"
            paid={false}
            checked={useCustomTuitionAmount}
            onToggle={onToggleCustomTuition}
          />
          {useCustomTuitionAmount && (
            <MoneyInput
              label={<span className="sr-only">Custom tuition amount</span>}
              value={customTuitionDollars}
              onChange={onCustomTuitionChange}
              placeholder={(defaultTuitionPart / 100).toFixed(2)}
            />
          )}
        </div>
      )}

      {totalCents > 0 && (
        <TotalBox
          hint={
            <>
              {includeSupplyFee && !paidSupplyFee && `Supply fee ${formatCents(SUPPLY_FEE_CENTS)}`}
              {includeSupplyFee && !paidSupplyFee && selectedMonths.size > 0 && ' + '}
              {selectedMonths.size > 0 && (
                useCustomTuitionAmount && customTuitionDollars
                  ? `Custom tuition ${formatCents(tuitionPart)}`
                  : `${selectedMonths.size} month${selectedMonths.size > 1 ? 's' : ''} ${formatCents(tuitionPart)}`
              )}
            </>
          }
        >
          Total: {formatCents(totalCents)}
        </TotalBox>
      )}
    </div>
  )
}

// ── Student search (combobox) ─────────────────────────────────────────────────

function StudentCombobox({
  search,
  onSearchChange,
  open,
  setOpen,
  students,
  selectedStudentId,
  onSelect,
}: {
  search: string
  onSearchChange: (v: string) => void
  open: boolean
  setOpen: (v: boolean) => void
  students: EnrolledStudentOption[]
  selectedStudentId: string | null
  onSelect: (s: EnrolledStudentOption) => void
}) {
  const id = useId()
  const listId = `${id}-list`
  const [activeIndex, setActiveIndex] = useState(-1)
  const showList = open && students.length > 0
  const optionId = (i: number) => `${id}-opt-${i}`

  function onKeyDown(e: KeyboardEvent<HTMLInputElement>) {
    if (e.key === 'ArrowDown') {
      e.preventDefault()
      setOpen(true)
      setActiveIndex((i) => Math.min(students.length - 1, i + 1))
    } else if (e.key === 'ArrowUp') {
      e.preventDefault()
      setActiveIndex((i) => Math.max(0, i - 1))
    } else if (e.key === 'Enter' && showList && activeIndex >= 0 && students[activeIndex]) {
      e.preventDefault()
      onSelect(students[activeIndex])
    } else if (e.key === 'Escape' && open) {
      e.preventDefault()
      setOpen(false)
    }
  }

  return (
    <div className="relative">
      <label htmlFor={id} className="sr-only">
        Student
      </label>
      <Search className="pointer-events-none absolute left-4 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--sf-soft)]" aria-hidden="true" />
      <input
        id={id}
        type="text"
        role="combobox"
        aria-expanded={showList}
        aria-controls={listId}
        aria-autocomplete="list"
        aria-activedescendant={showList && activeIndex >= 0 ? optionId(activeIndex) : undefined}
        autoComplete="off"
        placeholder="Search student or parent name…"
        value={search}
        onChange={(e) => {
          onSearchChange(e.target.value)
          setActiveIndex(-1)
        }}
        onFocus={() => setOpen(true)}
        onBlur={() => setOpen(false)}
        onKeyDown={onKeyDown}
        className={`${inputCls} !pl-11 !pr-11`}
      />
      {selectedStudentId ? (
        <CheckCircle2 className="pointer-events-none absolute right-4 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--sf-sage-deep)]" aria-hidden="true" />
      ) : (
        <ChevronDown className="pointer-events-none absolute right-4 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--sf-soft)]" aria-hidden="true" />
      )}

      {showList && (
        <ul
          id={listId}
          role="listbox"
          aria-label="Enrolled students"
          className="absolute z-20 mt-2 max-h-[320px] w-full overflow-y-auto rounded-[20px] bg-white py-1.5 shadow-[0_24px_60px_-24px_rgba(43,42,38,0.45)] ring-1 ring-[var(--sf-ink)]/10"
        >
          {students.map((s, i) => {
            const isSelected = s.studentId === selectedStudentId
            return (
              <li
                key={s.studentId}
                id={optionId(i)}
                role="option"
                aria-selected={isSelected}
                onMouseDown={(e) => {
                  e.preventDefault()
                  onSelect(s)
                }}
                onMouseEnter={() => setActiveIndex(i)}
                className={`flex cursor-pointer items-center gap-3 px-4 py-2.5 ${
                  i === activeIndex ? 'bg-[var(--sf-cream)]' : isSelected ? 'bg-[var(--sf-mint)]/40' : ''
                }`}
              >
                <PersonAvatar id={s.studentId} name={s.studentName} src={s.profileImageUrl} />
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-sm font-extrabold text-[var(--sf-ink)]">{s.studentName}</span>
                  {s.parentName && <span className="block truncate text-xs font-semibold text-[var(--sf-soft)]">{s.parentName}</span>}
                </span>
                <span className="hidden shrink-0 flex-wrap justify-end gap-1 min-[420px]:flex">
                  {s.programs.slice(0, 2).map((p) => (
                    <StatusPill key={p.paymentType + p.dropInProgram} tint="mint" size="xs">
                      {p.programLabel.split(' ')[0]}
                    </StatusPill>
                  ))}
                </span>
              </li>
            )
          })}
        </ul>
      )}
    </div>
  )
}

// ── Main Component ────────────────────────────────────────────────────────────

interface Props {
  enrolledStudents: EnrolledStudentOption[]
  existingPaymentsByStudent: Record<string, ExistingPayments>
}

type PaymentTypeKey = 'summer_tuition' | 'aftercare_tuition' | 'fun_friday_tuition' | 'homeschool_dropin' | 'school_year'

export function ManualPaymentClient({ enrolledStudents, existingPaymentsByStudent }: Props) {
  const router = useRouter()
  const notify = useNotify()
  const [search, setSearch] = useState('')
  const [showDropdown, setShowDropdown] = useState(false)
  const [selectedStudentId, setSelectedStudentId] = useState<string | null>(null)
  const [activeProgram, setActiveProgram] = useState<PaymentTypeKey>('summer_tuition')
  const [activeDropInProgram, setActiveDropInProgram] = useState<DropInProgramKey | null>(null)

  // Summer state
  const [selectedWeeks, setSelectedWeeks] = useState<Set<number>>(new Set())

  // Aftercare state
  const [selectedAftercareMonths, setSelectedAftercareMonths] = useState<Set<string>>(new Set())
  const [selectedAftercareDays, setSelectedAftercareDays] = useState<Set<string>>(new Set())

  // Fun friday state
  const [funFridaySeason, setFunFridaySeason] = useState<'summer' | 'school_year'>('school_year')
  const [selectedFunFridayMonths, setSelectedFunFridayMonths] = useState<Set<string>>(new Set())
  const [selectedFridays, setSelectedFridays] = useState<Set<string>>(new Set())

  // Homeschool state
  const [selectedWeekDays, setSelectedWeekDays] = useState<Record<number, Set<string>>>({})
  const [selectedSchoolYearHomeschoolMonthDays, setSelectedSchoolYearHomeschoolMonthDays] = useState<
    Record<number, Set<string>>
  >({})
  const [schoolYearHomeschoolTier, setSchoolYearHomeschoolTier] = useState<HomeschoolTier>('dropin')

  // School year state
  const [includeSupplyFee, setIncludeSupplyFee] = useState(false)
  const [selectedSchoolYearMonths, setSelectedSchoolYearMonths] = useState<Set<number>>(new Set())
  const [useCustomTuitionAmount, setUseCustomTuitionAmount] = useState(false)
  const [customTuitionDollars, setCustomTuitionDollars] = useState('')

  // Form state
  const [amountDollars, setAmountDollars] = useState('')
  const [notes, setNotes] = useState('')
  const [successMsg, setSuccessMsg] = useState('')
  const [errorMsg, setErrorMsg] = useState('')
  const [isPending, startTransition] = useTransition()

  const selectedStudent = useMemo(
    () => enrolledStudents.find((s) => s.studentId === selectedStudentId) ?? null,
    [enrolledStudents, selectedStudentId]
  )

  const emptyExistingPayments: ExistingPayments = {
    paidWeeks: [],
    paidAftercareMonths: [],
    paidAftercareDays: [],
    paidFunFridayMonths: [],
    paidFridays: [],
    paidHomeschoolSummerWeekDays: {},
    paidHomeschoolSchoolYearMonthDays: {},
    paidSupplyFee: false,
    paidSchoolYearMonths: [],
  }

  const existingPayments: ExistingPayments = selectedStudentId
    ? (existingPaymentsByStudent[selectedStudentId] ?? emptyExistingPayments)
    : emptyExistingPayments

  const filteredStudents = useMemo(() => {
    const q = search.toLowerCase()
    return enrolledStudents.filter(
      (s) =>
        s.studentName.toLowerCase().includes(q) ||
        (s.parentName ?? '').toLowerCase().includes(q)
    )
  }, [enrolledStudents, search])

  function selectStudent(s: EnrolledStudentOption) {
    setSelectedStudentId(s.studentId)
    setSearch(s.studentName)
    setShowDropdown(false)
    // Reset selections
    setSelectedWeeks(new Set())
    setSelectedAftercareMonths(new Set())
    setSelectedAftercareDays(new Set())
    setSelectedFunFridayMonths(new Set())
    setSelectedFridays(new Set())
    setSelectedWeekDays({})
    setSelectedSchoolYearHomeschoolMonthDays({})
    setSchoolYearHomeschoolTier('dropin')
    setIncludeSupplyFee(false)
    setSelectedSchoolYearMonths(new Set())
    setUseCustomTuitionAmount(false)
    setCustomTuitionDollars('')
    setFunFridaySeason(
      s.programs.some((p) => p.paymentType === 'school_year') ? 'school_year' : 'summer',
    )
    setSuccessMsg('')
    setErrorMsg('')
    // Default to first available program
    const first = s.programs[0]
    if (first) {
      setActiveProgram(first.paymentType)
      setActiveDropInProgram(
        first.paymentType === 'homeschool_dropin'
          ? (first.dropInProgram as DropInProgramKey | null) ?? 'summer_26'
          : null,
      )
    }
  }

  function resetSelections() {
    setSelectedWeeks(new Set())
    setSelectedAftercareMonths(new Set())
    setSelectedAftercareDays(new Set())
    setSelectedFunFridayMonths(new Set())
    setSelectedFridays(new Set())
    setSelectedWeekDays({})
    setSelectedSchoolYearHomeschoolMonthDays({})
    setSchoolYearHomeschoolTier('dropin')
    setIncludeSupplyFee(false)
    setSelectedSchoolYearMonths(new Set())
    setUseCustomTuitionAmount(false)
    setCustomTuitionDollars('')
    setAmountDollars('')
    setNotes('')
  }

  function toggleWeek(week: number) {
    setSelectedWeeks((prev) => {
      const next = new Set(prev)
      next.has(week) ? next.delete(week) : next.add(week)
      return next
    })
  }

  function toggleAftercareMonth(key: string) {
    setSelectedAftercareMonths((prev) => {
      const next = new Set(prev)
      if (next.has(key)) {
        next.delete(key)
      } else {
        next.add(key)
        // Remove individual day selections for this month
        const month = AFTERCARE_MONTHS.find((m) => m.key === key)
        if (month) {
          setSelectedAftercareDays((days) => {
            const nd = new Set(days)
            month.days.forEach((d) => nd.delete(d.date))
            return nd
          })
        }
      }
      return next
    })
  }

  function toggleAftercareDay(date: string) {
    setSelectedAftercareDays((prev) => {
      const next = new Set(prev)
      next.has(date) ? next.delete(date) : next.add(date)
      return next
    })
  }

  function toggleFunFridayMonth(key: string) {
    setSelectedFunFridayMonths((prev) => {
      const next = new Set(prev)
      if (next.has(key)) {
        next.delete(key)
      } else {
        next.add(key)
        const month = findFunFridayMonth(key)
        if (month) {
          setSelectedFridays((fridays) => {
            const nf = new Set(fridays)
            month.fridays.forEach((f) => nf.delete(f.date))
            return nf
          })
        }
      }
      return next
    })
  }

  function toggleFriday(date: string) {
    setSelectedFridays((prev) => {
      const next = new Set(prev)
      next.has(date) ? next.delete(date) : next.add(date)
      return next
    })
  }

  function toggleHomeschoolDay(week: number, day: string) {
    setSelectedWeekDays((prev) => {
      const weekSet = new Set(prev[week] ?? [])
      weekSet.has(day) ? weekSet.delete(day) : weekSet.add(day)
      return { ...prev, [week]: weekSet }
    })
  }

  function toggleSchoolYearHomeschoolDay(monthIndex: number, day: string) {
    setSelectedSchoolYearHomeschoolMonthDays((prev) => {
      const monthSet = new Set(prev[monthIndex] ?? [])
      monthSet.has(day) ? monthSet.delete(day) : monthSet.add(day)
      const next = { ...prev, [monthIndex]: monthSet }
      const maxDays = Math.max(
        0,
        ...Object.values(next).map((s) => s.size),
      )
      if (maxDays > 0) {
        setSchoolYearHomeschoolTier(deriveHomeschoolTier(maxDays))
      }
      return next
    })
  }

  function toggleSchoolYearMonth(index: number) {
    setSelectedSchoolYearMonths((prev) => {
      const next = new Set(prev)
      next.has(index) ? next.delete(index) : next.add(index)
      return next
    })
  }

  const activeHomeschoolProgram = useMemo(
    () =>
      selectedStudent?.programs.find(
        (p) =>
          p.paymentType === 'homeschool_dropin' &&
          p.dropInProgram === activeDropInProgram,
      ) ?? null,
    [selectedStudent, activeDropInProgram],
  )

  const schoolYearProgram = useMemo(
    () => selectedStudent?.programs.find((p) => p.paymentType === 'school_year') ?? null,
    [selectedStudent]
  )

  const schoolYearGradeTier = getGradeTier(schoolYearProgram?.childGrade ?? null)

  function buildMetadata(program: StudentProgram): Record<string, string> | null {
    if (activeProgram === 'summer_tuition') {
      if (selectedWeeks.size === 0) return null
      const allWeeks = selectedWeeks.size === 12
      return allWeeks
        ? { plan_type: 'full' }
        : { plan_type: 'weekly', weeks: Array.from(selectedWeeks).sort((a, b) => a - b).join(',') }
    }

    if (activeProgram === 'aftercare_tuition') {
      const months = Array.from(selectedAftercareMonths).join(',')
      const days = Array.from(selectedAftercareDays).join(',')
      if (!months && !days) return null
      const meta: Record<string, string> = {}
      if (months) meta.selected_months = months
      if (days) meta.selected_days = days
      return meta
    }

    if (activeProgram === 'fun_friday_tuition') {
      const months = Array.from(selectedFunFridayMonths).join(',')
      const fridays = Array.from(selectedFridays).join(',')
      if (!months && !fridays) return null
      const meta: Record<string, string> = {}
      if (months) meta.selected_months = months
      if (fridays) meta.selected_fridays = fridays
      return meta
    }

    if (activeProgram === 'homeschool_dropin') {
      const isSchoolYear = activeDropInProgram === 'school_year_26_27'
      const source = isSchoolYear ? selectedSchoolYearHomeschoolMonthDays : selectedWeekDays
      const selections: { week: number; days: string[] }[] = []
      for (const [weekStr, daySet] of Object.entries(source)) {
        const days = Array.from(daySet)
        if (days.length > 0) selections.push({ week: Number(weekStr), days })
      }
      if (selections.length === 0) return null

      const selectedWeeks = selections.map((s) => s.week).sort((a, b) => a - b)
      const allDays = [...new Set(selections.flatMap((s) => s.days))]

      if (isSchoolYear) {
        const gradeTier = getGradeTier(program.childGrade)
        return {
          program: 'school_year_26_27',
          tier: schoolYearHomeschoolTier,
          grade_tier: gradeTier,
          selected_weeks: selectedWeeks.join(','),
          selected_days: allDays.join(','),
          week_selections: JSON.stringify(selections),
        }
      }

      return {
        program: 'summer_26',
        tier: 'dropin',
        week_selections: JSON.stringify(selections),
      }
    }

    return null
  }

  function hasAnySelection(): boolean {
    if (activeProgram === 'summer_tuition') return selectedWeeks.size > 0
    if (activeProgram === 'aftercare_tuition') return selectedAftercareMonths.size > 0 || selectedAftercareDays.size > 0
    if (activeProgram === 'fun_friday_tuition') return selectedFunFridayMonths.size > 0 || selectedFridays.size > 0
    if (activeProgram === 'homeschool_dropin') {
      if (activeDropInProgram === 'school_year_26_27') {
        return Object.values(selectedSchoolYearHomeschoolMonthDays).some((s) => s.size > 0)
      }
      return Object.values(selectedWeekDays).some((s) => s.size > 0)
    }
    if (activeProgram === 'school_year') {
      const supplySelected = includeSupplyFee && !existingPayments.paidSupplyFee
      return supplySelected || selectedSchoolYearMonths.size > 0
    }
    return false
  }

  function handleSubmit() {
    if (!selectedStudent) return

    if (activeProgram === 'school_year') {
      if (!schoolYearProgram) return
      if (!hasAnySelection()) {
        setErrorMsg('Please select supply fee and/or at least one tuition month to mark as paid.')
        return
      }

      let customTuitionAmountCents: number | undefined
      if (useCustomTuitionAmount && selectedSchoolYearMonths.size > 0) {
        if (customTuitionDollars.trim() === '') {
          setErrorMsg('Please enter a custom tuition amount.')
          return
        }
        const cents = Math.round(parseFloat(customTuitionDollars) * 100)
        if (Number.isNaN(cents) || cents < 0) {
          setErrorMsg('Please enter a valid custom tuition amount.')
          return
        }
        customTuitionAmountCents = cents
      }

      setErrorMsg('')
      startTransition(async () => {
        const result = await createManualSchoolYearPayment({
          studentId: selectedStudent.studentId,
          parentId: selectedStudent.parentId,
          applicationId: schoolYearProgram.applicationId || undefined,
          includeSupplyFee,
          tuitionMonthIndices: Array.from(selectedSchoolYearMonths).sort((a, b) => a - b),
          gradeTier: schoolYearGradeTier,
          notes,
          customTuitionAmountCents,
        })

        notify(result, {
          success: `Payment recorded · ${selectedStudent.studentName}`,
          successMessage:
            result.createdCount && result.createdCount > 1
              ? `${result.createdCount} payments recorded successfully.`
              : 'Payment recorded successfully.',
          error: `Couldn't record payment · ${selectedStudent.studentName}`,
          retry: handleSubmit,
        })
        if (result.success) {
          setSuccessMsg(
            result.createdCount && result.createdCount > 1
              ? `${result.createdCount} payments recorded successfully.`
              : 'Payment recorded successfully.'
          )
          resetSelections()
          router.refresh()
        } else {
          setErrorMsg(result.error ?? 'Failed to record payment.')
        }
      })
      return
    }

    const program =
      activeProgram === 'homeschool_dropin'
        ? activeHomeschoolProgram
        : selectedStudent.programs.find((p) => p.paymentType === activeProgram)
    if (!program) return

    const metadata = buildMetadata(program)
    if (!metadata) {
      setErrorMsg('Please select at least one period to mark as paid.')
      return
    }

    setErrorMsg('')
    startTransition(async () => {
      const amountCents = amountDollars ? Math.round(parseFloat(amountDollars) * 100) : 0
      const result = await createManualPayment({
        studentId: selectedStudent.studentId,
        parentId: selectedStudent.parentId,
        paymentType: activeProgram,
        metadata,
        amountCents,
        notes,
        applicationId: program.applicationId || undefined,
      })

      notify(result, {
        success: `Payment recorded · ${selectedStudent.studentName}`,
        successMessage: `${program.programLabel} · Payment recorded successfully.`,
        error: `Couldn't record payment · ${selectedStudent.studentName}`,
        retry: handleSubmit,
      })
      if (result.success) {
        setSuccessMsg('Payment recorded successfully.')
        resetSelections()
        router.refresh()
      } else {
        setErrorMsg(result.error ?? 'Failed to record payment.')
      }
    })
  }

  const programTabKey = (p: StudentProgram) => p.paymentType + (p.dropInProgram ?? '')
  const activeTabKey =
    selectedStudent?.programs.find(
      (p) =>
        activeProgram === p.paymentType &&
        (p.paymentType !== 'homeschool_dropin' || p.dropInProgram === activeDropInProgram),
    ) ?? null
  const canSubmit = !isPending && hasAnySelection()

  return (
    <div
      className={`grid items-start gap-5 ${selectedStudent ? 'lg:grid-cols-[minmax(0,1fr)_320px]' : 'max-w-2xl'}`}
    >
      <div className="flex min-w-0 flex-col gap-5">
        {/* Student search */}
        <SectionCard emoji="🧒" title="Student" className="!overflow-visible !pb-5">
          <div className="mt-3">
            <StudentCombobox
              search={search}
              onSearchChange={(v) => {
                setSearch(v)
                setShowDropdown(true)
                if (!v) setSelectedStudentId(null)
              }}
              open={showDropdown}
              setOpen={setShowDropdown}
              students={filteredStudents}
              selectedStudentId={selectedStudentId}
              onSelect={selectStudent}
            />
          </div>
        </SectionCard>

        {/* Selected student form */}
        {selectedStudent && (
          <>
            {/* Program tabs */}
            <SectionCard emoji="📚" title="Program" className="!pb-5">
              <PillTabs
                label="Program"
                size="sm"
                className="mt-3 !mx-0 !px-0"
                value={activeTabKey ? programTabKey(activeTabKey) : ''}
                onChange={(key) => {
                  const p = selectedStudent.programs.find((x) => programTabKey(x) === key)
                  if (!p) return
                  setActiveProgram(p.paymentType)
                  setActiveDropInProgram(
                    p.paymentType === 'homeschool_dropin'
                      ? (p.dropInProgram as DropInProgramKey | null) ?? 'summer_26'
                      : null,
                  )
                  resetSelections()
                  setSuccessMsg('')
                  setErrorMsg('')
                }}
                options={selectedStudent.programs.map((p) => ({ value: programTabKey(p), label: p.programLabel }))}
              />
            </SectionCard>

            {/* Period picker */}
            <SectionCard emoji="🗓️" title={activeTabKey?.programLabel ?? 'Periods'} className="!pb-5">
              <div className="mt-3">
                {activeProgram === 'summer_tuition' && (
                  <SummerPicker
                    paidWeeks={existingPayments.paidWeeks}
                    selectedWeeks={selectedWeeks}
                    onToggle={toggleWeek}
                  />
                )}
                {activeProgram === 'aftercare_tuition' && (
                  <AftercarePicker
                    paidMonths={existingPayments.paidAftercareMonths}
                    paidDays={existingPayments.paidAftercareDays}
                    selectedMonths={selectedAftercareMonths}
                    selectedDays={selectedAftercareDays}
                    onToggleMonth={toggleAftercareMonth}
                    onToggleDay={toggleAftercareDay}
                  />
                )}
                {activeProgram === 'fun_friday_tuition' && (
                  <FunFridayPicker
                    season={funFridaySeason}
                    onSeasonChange={setFunFridaySeason}
                    paidMonths={existingPayments.paidFunFridayMonths}
                    paidFridays={existingPayments.paidFridays}
                    selectedMonths={selectedFunFridayMonths}
                    selectedFridays={selectedFridays}
                    onToggleMonth={toggleFunFridayMonth}
                    onToggleFriday={toggleFriday}
                  />
                )}
                {activeProgram === 'homeschool_dropin' && activeDropInProgram === 'summer_26' && (
                  <HomeschoolPicker
                    paidWeekDays={existingPayments.paidHomeschoolSummerWeekDays}
                    selectedWeekDays={selectedWeekDays}
                    onToggleDay={toggleHomeschoolDay}
                  />
                )}
                {activeProgram === 'homeschool_dropin' && activeDropInProgram === 'school_year_26_27' && (
                  <HomeschoolSchoolYearPicker
                    paidMonthDays={existingPayments.paidHomeschoolSchoolYearMonthDays}
                    selectedMonthDays={selectedSchoolYearHomeschoolMonthDays}
                    tier={schoolYearHomeschoolTier}
                    onToggleDay={toggleSchoolYearHomeschoolDay}
                    onTierChange={setSchoolYearHomeschoolTier}
                  />
                )}
                {activeProgram === 'school_year' && (
                  <SchoolYearPicker
                    paidSupplyFee={existingPayments.paidSupplyFee}
                    paidMonths={existingPayments.paidSchoolYearMonths}
                    includeSupplyFee={includeSupplyFee}
                    selectedMonths={selectedSchoolYearMonths}
                    gradeTier={schoolYearGradeTier}
                    useCustomTuitionAmount={useCustomTuitionAmount}
                    customTuitionDollars={customTuitionDollars}
                    onToggleSupplyFee={() => setIncludeSupplyFee((v) => !v)}
                    onToggleMonth={toggleSchoolYearMonth}
                    onToggleCustomTuition={() => setUseCustomTuitionAmount((v) => !v)}
                    onCustomTuitionChange={setCustomTuitionDollars}
                  />
                )}
              </div>
            </SectionCard>

            {/* Amount + notes */}
            <SectionCard emoji="✍️" title="Details" className="!pb-5">
              <div className={`mt-3 grid gap-4 ${activeProgram === 'school_year' ? '' : 'sm:grid-cols-2'}`}>
                {activeProgram !== 'school_year' && (
                  <MoneyInput label="Amount (optional)" value={amountDollars} onChange={setAmountDollars} placeholder="0.00" />
                )}
                <TextField label="Notes / Check #" placeholder="e.g. Check #1234" value={notes} onChange={setNotes} />
              </div>
            </SectionCard>
          </>
        )}
      </div>

      {/* Summary + submit: beside the form on desktop, after it on phones */}
      {selectedStudent && (
        <aside className="flex flex-col gap-4 lg:sticky lg:top-6">
          <section aria-label="Payment summary" className={`${cardBase} flex flex-col gap-4 p-5`}>
            <div className="flex min-w-0 items-center gap-3">
              <PersonAvatar id={selectedStudent.studentId} name={selectedStudent.studentName} src={selectedStudent.profileImageUrl} size="md" />
              <div className="min-w-0">
                <p className="truncate font-extrabold text-[var(--sf-ink)]">{selectedStudent.studentName}</p>
                {(selectedStudent.parentName || selectedStudent.parentEmail) && (
                  <p className="truncate text-xs font-semibold text-[var(--sf-soft)]">
                    {selectedStudent.parentName ?? selectedStudent.parentEmail}
                  </p>
                )}
              </div>
            </div>
            {activeTabKey && (
              <StatusPill tint="sky" size="xs" className="self-start">
                {activeTabKey.programLabel}
              </StatusPill>
            )}

            {/* Feedback messages */}
            {successMsg && (
              <div role="status" className="flex items-center gap-2 rounded-[16px] bg-[var(--sf-mint)]/60 px-4 py-3 text-sm font-bold text-[var(--sf-sage-deep)]">
                <CheckCircle2 className="h-4 w-4 shrink-0" aria-hidden="true" />
                {successMsg}
              </div>
            )}
            {errorMsg && (
              <div role="alert" className="rounded-[16px] bg-[var(--sf-coral)]/15 px-4 py-3 text-sm font-bold text-[var(--sf-coral-deep)]">
                {errorMsg}
              </div>
            )}

            {/* Submit */}
            <button
              type="button"
              onClick={handleSubmit}
              disabled={!canSubmit}
              aria-busy={isPending || undefined}
              className={`${btnSheetPrimary} disabled:!translate-y-0 disabled:cursor-not-allowed disabled:!bg-[var(--sf-ink)]/10 disabled:!text-[var(--sf-soft)] disabled:!shadow-none`}
            >
              {isPending ? (
                <><Spinner /> Recording payment…</>
              ) : (
                'Record Check Payment'
              )}
            </button>
          </section>
        </aside>
      )}
    </div>
  )
}
