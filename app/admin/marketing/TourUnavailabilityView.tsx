'use client'

import { useRef, useState, useTransition } from 'react'
import { ChevronLeft, ChevronRight } from 'lucide-react'
import {
  addTourUnavailability,
  deleteTourUnavailability,
  type TourUnavailability,
} from '@/app/actions/tourUnavailability'
import { addAdminTour } from '@/app/actions/addAdminTour'
import { updateTourBooking } from '@/app/actions/updateTourBooking'
import type { TourBooking } from './page'
import { sendTourReminderEmail } from '@/app/actions/sendTourReminderEmail'
import { sendTourThankYouEmail } from '@/app/actions/sendTourThankYouEmail'
import { EmailThread } from '../components/EmailThread'
import {
  entryAppliesToDate,
  formatTourDateKey,
  getFullDayBlockedDates,
  getPartialDateKeysForMonth,
  normalizeTourDateKey,
} from '@/app/lib/tour-availability'
import AdminSheet, { AdminConfirm } from '../_garden/AdminSheet'
import { DataTable, type DataColumn } from '../_garden/table'
import { StatusPill, TOUR_STATUS_TINT, type Tint } from '../_garden/status'
import { SheetField, SheetFieldGrid, SheetSection, SendButton } from '../_garden/sheetParts'
import { useNotify } from '../_garden/feedback'
import { IconButton, SelectField, TextArea, TextField } from '@/app/parent/_garden/fields'
import { Segmented } from '@/app/parent/_garden/tabs'
import { btnGhostSm, btnInkSm, btnSageSm } from '@/app/parent/_garden/ui'
import { MarketingEmpty, MarketingHeader, MarketingStats, useLatched } from './marketingParts'

const TIME_SLOTS = [
  '9:00 AM', '9:30 AM', '10:00 AM', '10:30 AM', '11:00 AM', '11:30 AM',
  '12:00 PM', '12:30 PM', '1:00 PM', '1:30 PM', '2:00 PM', '2:30 PM',
  '3:00 PM', '3:30 PM', '4:00 PM', '4:30 PM', '5:00 PM',
]

const TIME_SLOTS_15MIN = [
  '9:00 AM', '9:15 AM', '9:30 AM', '9:45 AM',
  '10:00 AM', '10:15 AM', '10:30 AM', '10:45 AM',
  '11:00 AM', '11:15 AM', '11:30 AM', '11:45 AM',
  '12:00 PM', '12:15 PM', '12:30 PM', '12:45 PM',
  '1:00 PM', '1:15 PM', '1:30 PM', '1:45 PM',
  '2:00 PM', '2:15 PM', '2:30 PM', '2:45 PM',
  '3:00 PM', '3:15 PM', '3:30 PM', '3:45 PM',
  '4:00 PM', '4:15 PM', '4:30 PM', '4:45 PM',
  '5:00 PM',
]

const MONTHS = [
  'January', 'February', 'March', 'April', 'May', 'June',
  'July', 'August', 'September', 'October', 'November', 'December',
]

const DAY_HEADERS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat']

function formatDateKey(year: number, month: number, day: number): string {
  return formatTourDateKey(year, month, day)
}

function formatDateKeyDisplay(dateKey: string): string {
  const [year, month, day] = dateKey.split('-').map(Number)
  return new Date(year, month - 1, day).toLocaleDateString('en-US', {
    weekday: 'long',
    month: 'long',
    day: 'numeric',
    year: 'numeric',
  })
}

function getDaysInMonth(year: number, month: number): number {
  return new Date(year, month + 1, 0).getDate()
}

function getFirstDayOfMonth(year: number, month: number): number {
  return new Date(year, month, 1).getDay()
}

const defaultForm = {
  unavailable_date: '',
  unavailable_time: '',
  reason: '',
  is_recurring: false,
}

/** Keeps a fresh form per opening: bumps when `isOpen` goes false → true. */
function useOpenGeneration(isOpen: boolean) {
  const [gen, setGen] = useState(0)
  const [wasOpen, setWasOpen] = useState(isOpen)
  if (isOpen !== wasOpen) {
    setWasOpen(isOpen)
    if (isOpen) setGen((g) => g + 1)
  }
  return gen
}

function SheetFooterButtons({
  formId,
  onCancel,
  busy,
  submitLabel,
}: {
  formId: string
  onCancel: () => void
  busy: boolean
  submitLabel: string
}) {
  return (
    <div className="flex gap-3">
      <button type="button" onClick={onCancel} disabled={busy} className={`${btnGhostSm} min-h-[52px] flex-1`}>
        Cancel
      </button>
      <button type="submit" form={formId} disabled={busy} className={`${btnSageSm} min-h-[52px] flex-1`}>
        {submitLabel}
      </button>
    </div>
  )
}

const formCard = 'flex flex-col gap-4 rounded-[24px] bg-white p-4 ring-1 ring-[var(--sf-ink)]/[0.06] sm:p-5'

// ─── AddBlockSidebar ──────────────────────────────────────────────────────────

interface AddBlockSidebarProps {
  isOpen: boolean
  onClose: () => void
  onAdded: (record: TourUnavailability) => void
  prefillDate?: string
  prefillTime?: string
}

function AddBlockForm({
  onClose,
  onAdded,
  prefillDate,
  prefillTime,
  onPendingChange,
}: Omit<AddBlockSidebarProps, 'isOpen'> & { onPendingChange: (p: boolean) => void }) {
  const [form, setForm] = useState(() => ({
    ...defaultForm,
    unavailable_date: prefillDate ?? '',
    unavailable_time: prefillTime ?? '',
  }))
  const [errors, setErrors] = useState<Record<string, string>>({})
  const [serverError, setServerError] = useState('')
  const [, startTransition] = useTransition()
  const notify = useNotify()

  const validate = () => {
    const newErrors: Record<string, string> = {}
    if (!form.unavailable_date) newErrors.unavailable_date = 'Date is required'
    return newErrors
  }

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault()
    const validationErrors = validate()
    if (Object.keys(validationErrors).length > 0) {
      setErrors(validationErrors)
      return
    }
    setErrors({})
    setServerError('')
    onPendingChange(true)

    startTransition(async () => {
      const result = await addTourUnavailability({
        unavailable_date: form.unavailable_date,
        unavailable_time: form.unavailable_time || null,
        reason: form.reason || null,
        is_recurring: form.is_recurring,
      })
      onPendingChange(false)

      const what = `${formatDateKeyDisplay(form.unavailable_date)}${form.unavailable_time ? `, ${form.unavailable_time}` : ''}`
      if (!result.success || !result.record) {
        setServerError(result.message)
        notify({ error: result.message }, { success: '', error: `Couldn't block · ${what}` })
        return
      }

      notify({}, { success: `Blocked · ${what}`, error: '' })
      onAdded(result.record)
      onClose()
    })
  }

  return (
    <form id="tour-add-block" onSubmit={handleSubmit} noValidate className={formCard}>
      <TextField
        label="Date *"
        type="date"
        value={form.unavailable_date}
        onChange={v => setForm(f => ({ ...f, unavailable_date: v }))}
        error={errors.unavailable_date}
      />

      <SelectField
        label="Time Slot (leave blank to block entire day)"
        value={form.unavailable_time}
        onChange={v => setForm(f => ({ ...f, unavailable_time: v }))}
        placeholder="— Entire day —"
        options={TIME_SLOTS.map(t => ({ value: t, label: t }))}
      />

      <TextField
        label="Reason (internal note)"
        value={form.reason}
        onChange={v => setForm(f => ({ ...f, reason: v }))}
        placeholder="e.g. Staff meeting, Holiday..."
        autoComplete="off"
      />

      <label className="flex min-h-11 cursor-pointer items-center gap-3 text-sm font-extrabold">
        <input
          type="checkbox"
          checked={form.is_recurring}
          onChange={e => setForm(f => ({ ...f, is_recurring: e.target.checked }))}
          className="h-5 w-5 cursor-pointer accent-[var(--sf-sage-deep)]"
        />
        Recurring weekly
      </label>

      {serverError && (
        <p role="alert" className="text-sm font-bold text-[var(--sf-coral-deep)]">{serverError}</p>
      )}
    </form>
  )
}

function AddBlockSidebar({ isOpen, onClose, onAdded, prefillDate, prefillTime }: AddBlockSidebarProps) {
  const gen = useOpenGeneration(isOpen)
  const [pending, setPending] = useState(false)

  return (
    <AdminSheet
      isOpen={isOpen}
      onClose={onClose}
      title="Block Date / Time"
      icon="⛔"
      footer={
        <SheetFooterButtons
          formId="tour-add-block"
          onCancel={onClose}
          busy={pending}
          submitLabel={pending ? 'Saving...' : 'Save Block'}
        />
      }
    >
      <AddBlockForm
        key={gen}
        onClose={onClose}
        onAdded={onAdded}
        prefillDate={prefillDate}
        prefillTime={prefillTime}
        onPendingChange={setPending}
      />
    </AdminSheet>
  )
}

// ─── AddTourSidebar ───────────────────────────────────────────────────────────

const GRADES = [
  'Pre-K', 'Kindergarten',
  '1st Grade', '2nd Grade', '3rd Grade', '4th Grade',
  '5th Grade', '6th Grade', '7th Grade', '8th Grade',
]

const HOW_OPTIONS: { value: string; label: string }[] = [
  { value: 'google', label: 'Google' },
  { value: 'social_media', label: 'Social Media' },
  { value: 'friend_family', label: 'Friend / Family' },
  { value: 'flyer', label: 'Flyer / Poster' },
  { value: 'other', label: 'Other' },
]

const defaultTourForm = {
  first_name: '',
  last_name: '',
  email: '',
  phone: '',
  child_name: '',
  child_grade: '',
  num_children: '1',
  tour_date: '',
  tour_time: '',
  how_did_you_hear: '',
  accommodations: '',
}

interface AddTourSidebarProps {
  isOpen: boolean
  onClose: () => void
  onAdded: (booking: TourBooking) => void
}

function AddTourForm({
  onClose,
  onAdded,
  onPendingChange,
}: Omit<AddTourSidebarProps, 'isOpen'> & { onPendingChange: (p: boolean) => void }) {
  const [form, setForm] = useState(defaultTourForm)
  const [errors, setErrors] = useState<Record<string, string>>({})
  const [serverError, setServerError] = useState('')
  const [, startTransition] = useTransition()
  const notify = useNotify()

  const validate = () => {
    const newErrors: Record<string, string> = {}
    if (!form.first_name.trim()) newErrors.first_name = 'First name is required'
    if (!form.last_name.trim()) newErrors.last_name = 'Last name is required'
    if (!form.email.trim()) newErrors.email = 'Email is required'
    else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(form.email)) newErrors.email = 'Please enter a valid email'
    if (!form.child_name.trim()) newErrors.child_name = 'Child name is required'
    if (!form.child_grade) newErrors.child_grade = 'Please select a grade'
    if (!form.tour_date) newErrors.tour_date = 'Tour date is required'
    if (!form.tour_time) newErrors.tour_time = 'Tour time is required'
    if (!form.how_did_you_hear) newErrors.how_did_you_hear = 'Please select an option'
    const nc = Number(form.num_children)
    if (isNaN(nc) || nc < 1 || nc > 5) newErrors.num_children = 'Must be between 1 and 5'
    return newErrors
  }

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault()
    const validationErrors = validate()
    if (Object.keys(validationErrors).length > 0) {
      setErrors(validationErrors)
      return
    }
    setErrors({})
    setServerError('')
    onPendingChange(true)

    startTransition(async () => {
      const result = await addAdminTour({
        first_name: form.first_name,
        last_name: form.last_name,
        email: form.email,
        phone: form.phone || undefined,
        child_name: form.child_name,
        child_grade: form.child_grade as Parameters<typeof addAdminTour>[0]['child_grade'],
        num_children: Number(form.num_children),
        tour_date: form.tour_date,
        tour_time: form.tour_time,
        how_did_you_hear: form.how_did_you_hear as Parameters<typeof addAdminTour>[0]['how_did_you_hear'],
        accommodations: form.accommodations || undefined,
      })
      onPendingChange(false)

      const who = `${form.first_name.trim()} ${form.last_name.trim()}`
      if (!result.success || !result.booking) {
        setServerError(result.message)
        notify({ error: result.message }, { success: '', error: `Couldn't add tour · ${who}` })
        return
      }

      notify({}, { success: `Tour added · ${who}`, error: '' })
      onAdded(result.booking)
      onClose()
    })
  }

  const set = (key: keyof typeof defaultTourForm) => (v: string) => setForm(f => ({ ...f, [key]: v }))

  return (
    <form id="tour-add-tour" onSubmit={handleSubmit} noValidate className={formCard}>
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        <TextField label="First Name *" value={form.first_name} onChange={set('first_name')} error={errors.first_name} placeholder="Jane" autoComplete="off" />
        <TextField label="Last Name *" value={form.last_name} onChange={set('last_name')} error={errors.last_name} placeholder="Smith" autoComplete="off" />
      </div>

      <TextField label="Email *" type="email" value={form.email} onChange={set('email')} error={errors.email} placeholder="jane@example.com" autoComplete="off" />
      <TextField label="Phone" type="tel" value={form.phone} onChange={set('phone')} placeholder="(555) 000-0000" autoComplete="off" />
      <TextField label="Child Name *" value={form.child_name} onChange={set('child_name')} error={errors.child_name} placeholder="Alex Smith" autoComplete="off" />

      <SelectField
        label="Child Grade *"
        value={form.child_grade}
        onChange={set('child_grade')}
        error={errors.child_grade}
        placeholder="— Select grade —"
        options={GRADES.map(g => ({ value: g, label: g }))}
      />

      <TextField
        label="Number of Children *"
        type="number"
        min={1}
        max={5}
        inputMode="numeric"
        value={form.num_children}
        onChange={set('num_children')}
        error={errors.num_children}
      />

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        <TextField label="Tour Date *" type="date" value={form.tour_date} onChange={set('tour_date')} error={errors.tour_date} />
        <SelectField
          label="Tour Time *"
          value={form.tour_time}
          onChange={set('tour_time')}
          error={errors.tour_time}
          placeholder="— Select time —"
          options={TIME_SLOTS.map(t => ({ value: t, label: t }))}
        />
      </div>

      <SelectField
        label="How Did They Hear? *"
        value={form.how_did_you_hear}
        onChange={set('how_did_you_hear')}
        error={errors.how_did_you_hear}
        placeholder="— Select option —"
        options={HOW_OPTIONS}
      />

      <TextArea
        label="Accommodations / Notes"
        value={form.accommodations}
        onChange={set('accommodations')}
        placeholder="Any accessibility needs or notes..."
      />

      {serverError && (
        <p role="alert" className="text-sm font-bold text-[var(--sf-coral-deep)]">{serverError}</p>
      )}
    </form>
  )
}

function AddTourSidebar({ isOpen, onClose, onAdded }: AddTourSidebarProps) {
  const gen = useOpenGeneration(isOpen)
  const [pending, setPending] = useState(false)

  return (
    <AdminSheet
      isOpen={isOpen}
      onClose={onClose}
      title="Add Tour Booking"
      icon="🧭"
      footer={
        <SheetFooterButtons
          formId="tour-add-tour"
          onCancel={onClose}
          busy={pending}
          submitLabel={pending ? 'Adding...' : 'Add Tour'}
        />
      }
    >
      <AddTourForm key={gen} onClose={onClose} onAdded={onAdded} onPendingChange={setPending} />
    </AdminSheet>
  )
}

// ─── AdminCalendarGrid ────────────────────────────────────────────────────────

interface AdminCalendarGridProps {
  selectedDate: string | null
  onSelectDate: (key: string) => void
  calendarMonth: number
  calendarYear: number
  onPrevMonth: () => void
  onNextMonth: () => void
  blockedDates: Set<string>
  partialDates: Set<string>
}

const LEGEND: { label: string; swatch: string }[] = [
  { label: 'Available', swatch: 'bg-white ring-1 ring-[var(--sf-ink)]/15' },
  { label: 'Partial', swatch: 'bg-[var(--sf-butter)]' },
  { label: 'Blocked', swatch: 'bg-[var(--sf-coral)]/40' },
]

function AdminCalendarGrid({
  selectedDate,
  onSelectDate,
  calendarMonth,
  calendarYear,
  onPrevMonth,
  onNextMonth,
  blockedDates,
  partialDates,
}: AdminCalendarGridProps) {
  const daysInMonth = getDaysInMonth(calendarYear, calendarMonth)
  const startOffset = getFirstDayOfMonth(calendarYear, calendarMonth)
  const totalCells = startOffset + daysInMonth
  const paddedCells = Math.ceil(totalCells / 7) * 7

  return (
    <section aria-label="Tour calendar" className="rounded-[28px] bg-white p-4 ring-1 ring-[var(--sf-ink)]/[0.06] sm:p-5">
      {/* Month navigation */}
      <div className="mb-3 flex items-center justify-between gap-2">
        <IconButton label="Previous month" onClick={onPrevMonth}>
          <ChevronLeft className="h-5 w-5" aria-hidden="true" />
        </IconButton>
        <h2 className="sf-display text-xl leading-none sm:text-2xl" aria-live="polite">
          {MONTHS[calendarMonth]} {calendarYear}
        </h2>
        <IconButton label="Next month" onClick={onNextMonth}>
          <ChevronRight className="h-5 w-5" aria-hidden="true" />
        </IconButton>
      </div>

      {/* Legend */}
      <div className="mb-3 flex flex-wrap gap-3">
        {LEGEND.map(({ label, swatch }) => (
          <span key={label} className="inline-flex items-center gap-1.5 text-xs font-bold text-[var(--sf-soft)]">
            <span aria-hidden="true" className={`h-3 w-3 rounded-[4px] ${swatch}`} />
            {label}
          </span>
        ))}
      </div>

      {/* Day headers */}
      <div className="mb-1.5 grid grid-cols-7 gap-1" aria-hidden="true">
        {DAY_HEADERS.map(d => (
          <div key={d} className="py-1 text-center text-[11px] font-extrabold uppercase tracking-wide text-[var(--sf-soft)]">
            {d}
          </div>
        ))}
      </div>

      {/* Day cells */}
      <div className="grid grid-cols-7 gap-1">
        {Array.from({ length: paddedCells }).map((_, idx) => {
          const dayNum = idx - startOffset + 1
          if (dayNum < 1 || dayNum > daysInMonth) {
            return <div key={idx} />
          }

          const dateKey = formatDateKey(calendarYear, calendarMonth, dayNum)
          const isSelected = selectedDate === dateKey
          const isFullyBlocked = blockedDates.has(dateKey)
          const isPartial = !isFullyBlocked && partialDates.has(dateKey)

          const tone = isSelected
            ? 'bg-[var(--sf-ink)] text-white font-extrabold'
            : isFullyBlocked
              ? 'bg-[var(--sf-coral)]/40 text-[var(--sf-coral-deep)] font-bold'
              : isPartial
                ? 'bg-[var(--sf-butter)] text-[#7a5b00] font-bold'
                : 'bg-white text-[var(--sf-ink)] ring-1 ring-[var(--sf-ink)]/10 hover:ring-[var(--sf-ink)]/30'
          const state = isFullyBlocked ? ', blocked' : isPartial ? ', partly blocked' : ''

          return (
            <button
              key={idx}
              type="button"
              onClick={() => onSelectDate(dateKey)}
              aria-pressed={isSelected}
              aria-label={`${MONTHS[calendarMonth]} ${dayNum}${state}`}
              className={`flex aspect-square min-h-10 cursor-pointer items-center justify-center rounded-[12px] text-sm tabular-nums transition focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-[var(--sf-sky)] ${tone}`}
            >
              {dayNum}
            </button>
          )
        })}
      </div>
    </section>
  )
}

// ─── BlockDetailSidebar ───────────────────────────────────────────────────────

interface BlockDetailSidebarProps {
  record: TourUnavailability | null
  booking: TourBooking | null
  onClose: () => void
  onDeleted: (id: string) => void
}

function BlockDetailSidebar({ record: openRecord, booking: openBooking, onClose, onDeleted }: BlockDetailSidebarProps) {
  const [confirmOpen, setConfirmOpen] = useState(false)
  const [isPending, startTransition] = useTransition()
  const notify = useNotify()
  const record = useLatched(openRecord)
  const [booking, setBooking] = useState(openBooking)
  if (openRecord && openBooking !== booking) setBooking(openBooking)

  const handleDelete = () => {
    if (!record) return
    const target = record
    const what = `${formatDateKeyDisplay(target.unavailable_date)}${target.unavailable_time ? `, ${target.unavailable_time}` : ''}`
    startTransition(async () => {
      const result = await deleteTourUnavailability(target.id).catch(() => null)
      notify(result?.success ? {} : { error: result?.message ?? 'Failed to delete block.' }, {
        success: `Block removed · ${what}`,
        error: `Couldn't remove block · ${what}`,
        retry: handleDelete,
      })
      if (result?.success) {
        setConfirmOpen(false)
        onDeleted(target.id)
        onClose()
      }
    })
  }

  const isBooked = !!record?.booking_id
  const isFullDay = record?.unavailable_time === null

  const footer = (
    <button type="button" onClick={() => setConfirmOpen(true)} className={`${btnGhostSm} min-h-[52px] w-full !text-[var(--sf-coral-deep)]`}>
      Remove Block
    </button>
  )

  return (
    <>
      <AdminSheet
        isOpen={!!openRecord}
        onClose={onClose}
        title={isBooked ? 'Booked Slot' : 'Manual Block'}
        icon={isBooked ? '📅' : '⛔'}
        note={record ? formatDateKeyDisplay(record.unavailable_date) : undefined}
        footer={footer}
      >
        {record && (
          <>
            <SheetSection
              title="Block"
              action={
                <StatusPill tint={isBooked ? 'sky' : 'butter'} size="xs">
                  {isBooked ? 'Booked by a family' : 'Manually blocked'}
                </StatusPill>
              }
            >
              <SheetFieldGrid>
                <SheetField label="Date" value={formatDateKeyDisplay(record.unavailable_date)} />
                <SheetField label="Time" value={isFullDay ? 'Entire day' : record.unavailable_time!} />
                <SheetField label="Recurring Weekly" value={record.is_recurring ? 'Yes' : 'No'} />
                <SheetField
                  label="Created"
                  value={new Date(record.created_at).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric', hour: 'numeric', minute: '2-digit' })}
                />
              </SheetFieldGrid>
              {record.reason ? <SheetField label="Reason" value={record.reason} /> : null}
            </SheetSection>

            {/* Booking details if linked */}
            {isBooked && booking && (
              <SheetSection title="Booking Details">
                <SheetFieldGrid>
                  <SheetField label="Parent Name" value={`${booking.first_name} ${booking.last_name}`} />
                  <SheetField label="Email" value={booking.email} />
                  <SheetField label="Phone" value={booking.phone ?? '—'} />
                  <SheetField label="Child Name" value={booking.child_name} />
                  <SheetField label="Child Grade" value={booking.child_grade} />
                  <SheetField label="Children Attending" value={String(booking.num_children)} />
                  <SheetField
                    label="How They Heard"
                    value={({ google: 'Google', social_media: 'Social Media', friend_family: 'Friend / Family', flyer: 'Flyer / Poster', other: 'Other' } as Record<string, string>)[booking.how_did_you_hear] ?? booking.how_did_you_hear}
                  />
                  <SheetField
                    label="Booking Status"
                    value={booking.status.charAt(0).toUpperCase() + booking.status.slice(1).replace('_', ' ')}
                  />
                </SheetFieldGrid>
                {booking.accommodations ? <SheetField label="Accommodations" value={booking.accommodations} /> : null}
              </SheetSection>
            )}
          </>
        )}
      </AdminSheet>

      <AdminConfirm
        open={confirmOpen}
        onClose={() => setConfirmOpen(false)}
        onConfirm={handleDelete}
        title="Remove Block"
        body="Are you sure you want to remove this block? This cannot be undone."
        confirmLabel="Yes, Remove"
        busyLabel="Removing…"
        busy={isPending}
        tone="danger"
      />
    </>
  )
}

// ─── AdminTimeSlotPanel ───────────────────────────────────────────────────────

type SlotFilter = 'all' | 'available' | 'blocked'

interface AdminTimeSlotPanelProps {
  selectedDate: string | null
  blockedTimesForDate: Set<string>
  blockedRecordsForDate: TourUnavailability[]
  isFullDayBlocked: boolean
  fullDayRecord: TourUnavailability | undefined
  filter: SlotFilter
  onFilterChange: (f: SlotFilter) => void
  onSlotClick: (time: string, isBlocked: boolean) => void
  onViewFullDay: () => void
}

const SLOT_FILTER_LABEL: Record<SlotFilter, string> = { all: 'All', available: 'Available', blocked: 'Blocked' }

function AdminTimeSlotPanel({
  selectedDate,
  blockedTimesForDate,
  blockedRecordsForDate,
  isFullDayBlocked,
  filter,
  onFilterChange,
  onSlotClick,
  onViewFullDay,
}: AdminTimeSlotPanelProps) {
  const filters: SlotFilter[] = ['all', 'available', 'blocked']

  const visibleSlots = TIME_SLOTS.filter(slot => {
    const isBlocked = blockedTimesForDate.has(slot)
    if (filter === 'available') return !isBlocked
    if (filter === 'blocked') return isBlocked
    return true
  })

  return (
    <section aria-label="Time slots" className="flex flex-col gap-4 rounded-[28px] bg-white p-4 ring-1 ring-[var(--sf-ink)]/[0.06] sm:p-5">
      {!selectedDate ? (
        <div className="flex min-h-[200px] flex-col items-center justify-center gap-2 text-center">
          <span className="text-3xl" aria-hidden="true">🗓️</span>
          <p className="text-sm font-semibold text-[var(--sf-soft)]">
            Click any day on the calendar<br />to see time slots.
          </p>
        </div>
      ) : (
        <>
          {/* Date header */}
          <div>
            <p className="text-xs font-bold text-[var(--sf-soft)]">Selected</p>
            <p className="text-[17px] font-extrabold leading-snug">{formatDateKeyDisplay(selectedDate)}</p>
          </div>

          {/* Full-day block button */}
          {isFullDayBlocked ? (
            <button
              type="button"
              onClick={onViewFullDay}
              className="flex min-h-11 w-full cursor-pointer items-center justify-between gap-3 rounded-[16px] bg-[var(--sf-coral)]/30 px-4 text-sm font-extrabold text-[var(--sf-coral-deep)] transition hover:bg-[var(--sf-coral)]/40 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-[var(--sf-sky)]"
            >
              <span>Full day blocked</span>
              <span className="text-xs font-semibold opacity-80">click to view</span>
            </button>
          ) : (
            <button type="button" onClick={() => onSlotClick('', false)} className={`${btnGhostSm} w-full`}>
              + Block entire day
            </button>
          )}

          {/* Filter pills */}
          <Segmented
            label="Show time slots"
            fullWidth
            value={filter}
            onChange={onFilterChange}
            options={filters.map(f => ({ value: f, label: SLOT_FILTER_LABEL[f] }))}
          />

          {/* Time slots */}
          <ul className="grid max-h-[400px] grid-cols-2 gap-1.5 overflow-y-auto pr-0.5 sm:grid-cols-3 md:grid-cols-1">
            {visibleSlots.length === 0 ? (
              <li className="col-span-full py-4 text-center text-sm font-semibold text-[var(--sf-soft)]">
                No {filter === 'all' ? '' : filter} slots to show.
              </li>
            ) : (
              visibleSlots.map(slot => {
                const isBlocked = blockedTimesForDate.has(slot)
                const record = isBlocked
                  ? blockedRecordsForDate.find(r => r.unavailable_time === slot)
                  : undefined

                return (
                  <li key={slot}>
                    <button
                      type="button"
                      onClick={() => onSlotClick(slot, isBlocked)}
                      title={record?.reason ?? undefined}
                      aria-label={isBlocked ? `${slot}, blocked${record?.reason ? ` (${record.reason})` : ''}. View block` : `${slot}, available. Block this time`}
                      className={`flex min-h-11 w-full cursor-pointer flex-col items-start justify-center rounded-[14px] px-3 py-1.5 text-left text-sm font-extrabold transition focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-[var(--sf-sky)] md:flex-row md:items-center md:justify-between md:gap-3 ${
                        isBlocked
                          ? 'bg-[var(--sf-coral)]/25 text-[var(--sf-coral-deep)] hover:bg-[var(--sf-coral)]/35'
                          : 'bg-[var(--sf-mint)]/70 text-[var(--sf-sage-deep)] hover:bg-[var(--sf-mint)]'
                      }`}
                    >
                      <span className="tabular-nums">{slot}</span>
                      {isBlocked && (
                        <span className="max-w-full truncate text-[11px] font-semibold opacity-80">
                          {record?.reason ? record.reason : 'click to view'}
                        </span>
                      )}
                    </button>
                  </li>
                )
              })
            )}
          </ul>
        </>
      )}
    </section>
  )
}

// ─── TourBookingsTable ────────────────────────────────────────────────────────

const STATUS_STYLES: Record<TourBooking['status'], { label: string }> = {
  pending:   { label: 'Pending' },
  confirmed: { label: 'Confirmed' },
  cancelled: { label: 'Cancelled' },
  completed: { label: 'Completed' },
  no_show:   { label: 'No Show' },
}

function TourStatusPill({ status }: { status: TourBooking['status'] }) {
  return (
    <StatusPill tint={(TOUR_STATUS_TINT[status] ?? 'sky') as Tint} size="xs">
      {STATUS_STYLES[status].label}
    </StatusPill>
  )
}

const HOW_LABELS: Record<string, string> = {
  google: 'Google',
  social_media: 'Social Media',
  friend_family: 'Friend / Family',
  flyer: 'Flyer / Poster',
  other: 'Other',
}

function formatBookingDate(dateStr: string): string {
  const [y, m, d] = dateStr.split('-').map(Number)
  return new Date(y, m - 1, d).toLocaleDateString('en-US', {
    weekday: 'short',
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  })
}

function formatCreatedAt(iso: string): string {
  return new Date(iso).toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
  })
}

const parentName = (b: TourBooking) => `${b.first_name} ${b.last_name}`

function TourBookingsTable({ bookings, onBookingUpdated }: { bookings: TourBooking[]; onBookingUpdated: (b: TourBooking) => void }) {
  const [selected, setSelected] = useState<TourBooking | null>(null)
  const [sending, setSending] = useState(false)
  const [reminderSent, setReminderSent] = useState(false)
  const [thankYouSending, setThankYouSending] = useState(false)
  const [thankYouSent, setThankYouSent] = useState(false)
  const [isEditing, setIsEditing] = useState(false)
  const [editDate, setEditDate] = useState('')
  const [editTime, setEditTime] = useState('')
  const [editError, setEditError] = useState('')
  const [isSaving, startSaveTransition] = useTransition()
  const notify = useNotify()
  const shown = useLatched(selected)
  const today = new Date().toISOString().split('T')[0]

  async function handleSendReminder() {
    if (!selected) return
    const b = selected
    setSending(true)
    const res = await sendTourReminderEmail({
      firstName: b.first_name,
      email: b.email,
      tourDate: formatBookingDate(b.tour_date),
      tourTime: b.tour_time,
    }).catch(() => null)
    setSending(false)
    if (res?.success) setReminderSent(true)
    notify(res?.success ? {} : { error: res?.error ?? 'Failed to send email' }, {
      success: `Tour reminder sent · ${parentName(b)}`,
      error: `Couldn't send tour reminder · ${parentName(b)}`,
      retry: handleSendReminder,
    })
  }

  async function handleSendThankYou() {
    if (!selected) return
    const b = selected
    setThankYouSending(true)
    const res = await sendTourThankYouEmail({
      firstName: b.first_name,
      email: b.email,
    }).catch(() => null)
    setThankYouSending(false)
    if (res?.success) setThankYouSent(true)
    notify(res?.success ? {} : { error: res?.error ?? 'Failed to send email' }, {
      success: `Thank-you email sent · ${parentName(b)}`,
      error: `Couldn't send thank-you email · ${parentName(b)}`,
      retry: handleSendThankYou,
    })
  }

  function closePanel() {
    setSelected(null)
    setReminderSent(false)
    setThankYouSent(false)
    setIsEditing(false)
    setEditError('')
  }

  function startEditing() {
    if (!selected) return
    setEditDate(selected.tour_date)
    setEditTime(selected.tour_time)
    setEditError('')
    setIsEditing(true)
  }

  function cancelEditing() {
    setIsEditing(false)
    setEditError('')
  }

  function handleSaveEdit() {
    if (!selected) return
    const b = selected
    setEditError('')
    startSaveTransition(async () => {
      const result = await updateTourBooking({ id: b.id, tour_date: editDate, tour_time: editTime })
      if (!result.success || !result.booking) {
        setEditError(result.message)
        notify({ error: result.message }, { success: '', error: `Couldn't update tour · ${parentName(b)}` })
        return
      }
      notify({}, {
        success: `Tour moved · ${parentName(b)}`,
        successMessage: `${formatBookingDate(result.booking.tour_date)}, ${result.booking.tour_time}`,
        error: '',
      })
      setSelected(result.booking)
      onBookingUpdated(result.booking)
      setIsEditing(false)
    })
  }

  const upcoming = bookings.filter(b => b.tour_date >= today && b.status !== 'cancelled')
  const pendingCount = bookings.filter(b => b.status === 'pending').length

  const columns: DataColumn<TourBooking>[] = [
    { key: 'date', label: 'Date', width: '9.5rem', render: (b) => <span className="whitespace-nowrap font-extrabold">{formatBookingDate(b.tour_date)}</span> },
    { key: 'time', label: 'Time', width: '6rem', render: (b) => <span className="whitespace-nowrap">{b.tour_time}</span> },
    { key: 'parent', label: 'Parent', render: (b) => <span className="font-bold">{parentName(b)}</span> },
    { key: 'child', label: 'Child', render: (b) => b.child_name },
    { key: 'grade', label: 'Grade', width: '7.5rem', render: (b) => b.child_grade },
    { key: 'status', label: 'Status', width: '7rem', render: (b) => <TourStatusPill status={b.status} /> },
    { key: 'booked', label: 'Booked At', width: '11rem', render: (b) => <span className="whitespace-nowrap text-[var(--sf-soft)]">{formatCreatedAt(b.created_at)}</span> },
  ]

  return (
    <section aria-labelledby="scheduled-tours" className="mt-4 flex flex-col gap-5">
      {/* Section header */}
      <div>
        <h2 id="scheduled-tours" className="sf-display text-[1.7rem] leading-none sm:text-[2rem]">Scheduled Tours</h2>
        <p className="mt-1.5 text-[15px] font-semibold text-[var(--sf-soft)]">All tour bookings submitted by families.</p>
      </div>

      {/* Stats */}
      <MarketingStats
        label="Tour booking totals"
        stats={[
          { label: 'Total Bookings', value: bookings.length },
          { label: 'Upcoming', value: upcoming.length, tint: 'sky' },
          { label: 'Pending', value: pendingCount, tint: 'butter' },
        ]}
      />

      {bookings.length === 0 ? (
        <MarketingEmpty>No tour bookings yet.</MarketingEmpty>
      ) : (
        <DataTable
          caption="Scheduled tours"
          columns={columns}
          rows={bookings}
          rowKey={(b) => b.id}
          rowLabel={(b) => `Open tour · ${parentName(b)}`}
          onRowClick={setSelected}
          activeKey={selected?.id ?? null}
          cardsBelow="lg"
          renderCard={(b) => (
            <div className="flex flex-col gap-1.5">
              <div className="flex items-start justify-between gap-2">
                <p className="min-w-0 text-[15px] font-extrabold">
                  {formatBookingDate(b.tour_date)} <span className="font-semibold text-[var(--sf-soft)]">· {b.tour_time}</span>
                </p>
                <TourStatusPill status={b.status} />
              </div>
              <p className="truncate text-sm font-semibold">
                {parentName(b)}
                <span className="font-normal text-[var(--sf-soft)]"> · {b.child_name} ({b.child_grade})</span>
              </p>
              <p className="text-xs font-semibold text-[var(--sf-soft)]">Booked {formatCreatedAt(b.created_at)}</p>
            </div>
          )}
        />
      )}

      {/* Detail sheet */}
      <AdminSheet
        isOpen={!!selected}
        onClose={closePanel}
        title={shown ? parentName(shown) : ''}
        icon="🧭"
        note="Tour Booking"
      >
        {shown && (
          <>
            <SheetSection
              title="Tour"
              action={
                !isEditing ? (
                  <button type="button" onClick={startEditing} className={`${btnGhostSm} !min-h-9 !px-3 !text-xs`}>
                    Edit Date &amp; Time
                  </button>
                ) : null
              }
            >
              {/* Tour Date / Time — inline editable */}
              {isEditing ? (
                <>
                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                    <TextField label="Tour Date" type="date" value={editDate} onChange={setEditDate} />
                    <SelectField
                      label="Tour Time"
                      value={editTime}
                      onChange={setEditTime}
                      options={TIME_SLOTS_15MIN.map(t => ({ value: t, label: t }))}
                    />
                  </div>
                  {editError && <p role="alert" className="text-sm font-bold text-[var(--sf-coral-deep)]">{editError}</p>}
                  <div className="flex gap-2">
                    <button type="button" onClick={cancelEditing} disabled={isSaving} className={`${btnGhostSm} flex-1`}>
                      Cancel
                    </button>
                    <button type="button" onClick={handleSaveEdit} disabled={isSaving} className={`${btnInkSm} flex-1`}>
                      {isSaving ? 'Saving…' : 'Save'}
                    </button>
                  </div>
                </>
              ) : (
                <SheetFieldGrid>
                  <SheetField label="Tour Date" value={formatBookingDate(shown.tour_date)} />
                  <SheetField label="Tour Time" value={shown.tour_time} />
                </SheetFieldGrid>
              )}
            </SheetSection>

            <SheetSection title="Booking" action={<TourStatusPill status={shown.status} />}>
              <SheetFieldGrid>
                <SheetField label="Status" value={STATUS_STYLES[shown.status].label} />
                <SheetField label="Email" value={shown.email} />
                <SheetField label="Phone" value={shown.phone ?? '—'} />
                <SheetField label="Child Name" value={shown.child_name} />
                <SheetField label="Child Grade" value={shown.child_grade} />
                <SheetField label="Children Attending" value={shown.num_children} />
                <SheetField label="How Did They Hear" value={HOW_LABELS[shown.how_did_you_hear] ?? shown.how_did_you_hear} />
                <SheetField label="Booked At" value={formatCreatedAt(shown.created_at)} />
              </SheetFieldGrid>
              <SheetField label="Accommodations / Notes" value={shown.accommodations ?? '—'} />
            </SheetSection>

            <SheetSection title="Outreach">
              <SendButton
                label="Send Tour Reminder"
                sentLabel="Reminder Sent ✓"
                sending={sending}
                sent={reminderSent}
                onClick={handleSendReminder}
              />
              <SendButton
                label="Send Thank You Email"
                sentLabel="Thank You Sent ✓"
                sending={thankYouSending}
                sent={thankYouSent}
                onClick={handleSendThankYou}
              />
            </SheetSection>

            <SheetSection title="Email History">
              <EmailThread emailAddress={shown.email} />
            </SheetSection>
          </>
        )}
      </AdminSheet>
    </section>
  )
}

// ─── TourUnavailabilityView ───────────────────────────────────────────────────

export function TourUnavailabilityView({ initial, tourBookings }: { initial: TourUnavailability[]; tourBookings: TourBooking[] }) {
  const now = new Date()
  const [records, setRecords] = useState(initial)
  const [bookings, setBookings] = useState(tourBookings)
  const [showAdd, setShowAdd] = useState(false)
  const [showAddTour, setShowAddTour] = useState(false)
  const [selectedBlock, setSelectedBlock] = useState<TourUnavailability | null>(null)
  const slotsRef = useRef<HTMLDivElement>(null)

  const [calendarMonth, setCalendarMonth] = useState(now.getMonth())
  const [calendarYear, setCalendarYear] = useState(now.getFullYear())
  const [selectedDate, setSelectedDate] = useState<string | null>(null)
  const [prefillDate, setPrefillDate] = useState('')
  const [prefillTime, setPrefillTime] = useState('')
  const [slotFilter, setSlotFilter] = useState<SlotFilter>('all')

  function handlePrevMonth() {
    if (calendarMonth === 0) { setCalendarMonth(11); setCalendarYear(y => y - 1) }
    else setCalendarMonth(m => m - 1)
  }

  function handleNextMonth() {
    if (calendarMonth === 11) { setCalendarMonth(0); setCalendarYear(y => y + 1) }
    else setCalendarMonth(m => m + 1)
  }

  function handleSelectDate(key: string) {
    setSelectedDate(key)
    setSlotFilter('all')
    // On phones the slots sit under the calendar: bring them into view.
    if (window.matchMedia('(max-width: 767px)').matches) {
      requestAnimationFrame(() => slotsRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' }))
    }
  }

  function handleSlotClick(time: string, isBlocked: boolean) {
    if (isBlocked && time !== '') {
      const record = blockedRecordsForDate.find(r => r.unavailable_time === time)
      if (record) setSelectedBlock(record)
    } else {
      setPrefillDate(selectedDate ?? '')
      setPrefillTime(time)
      setShowAdd(true)
    }
  }

  function handleViewFullDay() {
    if (fullDayRecord) setSelectedBlock(fullDayRecord)
  }

  const blockedDates = getFullDayBlockedDates(records)

  const partialDates = getPartialDateKeysForMonth(
    records,
    calendarYear,
    calendarMonth,
  )

  const blockedRecordsForDate: TourUnavailability[] = selectedDate
    ? records.filter((r) => entryAppliesToDate(r, selectedDate))
    : []

  const blockedTimesForDate = new Set<string>(blockedRecordsForDate.map(r => r.unavailable_time as string))

  const isFullDayBlocked = blockedDates.has(selectedDate ?? '')
  const fullDayRecord = records.find(
    (r) =>
      normalizeTourDateKey(r.unavailable_date) === selectedDate &&
      r.unavailable_time === null,
  )

  return (
    <div className="flex flex-col gap-6">
      {/* Header */}
      <MarketingHeader
        title="Tour Unavailability"
        subtitle="Click a day to manage time slots. Blocked times are hidden from the /tour calendar."
        actions={
          <>
            <button type="button" onClick={() => setShowAddTour(true)} className={btnGhostSm}>
              + Add Tour
            </button>
            <button
              type="button"
              onClick={() => { setPrefillDate(''); setPrefillTime(''); setShowAdd(true) }}
              className={btnInkSm}
            >
              + Block Date
            </button>
          </>
        }
      />

      {/* Two-panel calendar layout */}
      <div className="grid grid-cols-1 gap-4 md:grid-cols-[3fr_2fr] md:gap-6">
        <AdminCalendarGrid
          selectedDate={selectedDate}
          onSelectDate={handleSelectDate}
          calendarMonth={calendarMonth}
          calendarYear={calendarYear}
          onPrevMonth={handlePrevMonth}
          onNextMonth={handleNextMonth}
          blockedDates={blockedDates}
          partialDates={partialDates}
        />
        <div ref={slotsRef} className="scroll-mt-20">
          <AdminTimeSlotPanel
            selectedDate={selectedDate}
            blockedTimesForDate={blockedTimesForDate}
            blockedRecordsForDate={blockedRecordsForDate}
            isFullDayBlocked={isFullDayBlocked}
            fullDayRecord={fullDayRecord}
            filter={slotFilter}
            onFilterChange={setSlotFilter}
            onSlotClick={handleSlotClick}
            onViewFullDay={handleViewFullDay}
          />
        </div>
      </div>

      <AddBlockSidebar
        isOpen={showAdd}
        onClose={() => { setShowAdd(false); setPrefillDate(''); setPrefillTime('') }}
        onAdded={record => setRecords(prev => [record, ...prev])}
        prefillDate={prefillDate}
        prefillTime={prefillTime}
      />

      <BlockDetailSidebar
        record={selectedBlock}
        booking={selectedBlock?.booking_id
          ? (bookings.find(b => b.id === selectedBlock.booking_id) ?? null)
          : null}
        onClose={() => setSelectedBlock(null)}
        onDeleted={id => setRecords(prev => prev.filter(r => r.id !== id))}
      />

      <AddTourSidebar
        isOpen={showAddTour}
        onClose={() => setShowAddTour(false)}
        onAdded={b => setBookings(prev => [b, ...prev])}
      />

      <TourBookingsTable
        bookings={bookings}
        onBookingUpdated={b => setBookings(prev => prev.map(x => x.id === b.id ? b : x))}
      />
    </div>
  )
}
