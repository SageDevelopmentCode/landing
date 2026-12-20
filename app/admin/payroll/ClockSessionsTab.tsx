'use client'

import { useState, useTransition, useEffect, useMemo } from 'react'
import { ChevronDown, ChevronRight, Check, X, Plus, FileText } from 'lucide-react'
import AdminSheet, { AdminConfirm } from '../_garden/AdminSheet'
import { DataTable, type DataColumn } from '../_garden/table'
import { FilterChips } from '../_garden/filters'
import { StatusPill } from '../_garden/status'
import { PersonAvatar } from '../_garden/avatar'
import { useNotify } from '../_garden/feedback'
import { Segmented } from '@/app/parent/_garden/tabs'
import { EmptyState } from '@/app/parent/_garden/states'
import { IconButton, PencilIcon, SelectField, TextField, TrashIcon, inputCls } from '@/app/parent/_garden/fields'
import { Spinner, btnGhostSm, btnInkSm, btnSheetPrimary } from '@/app/parent/_garden/ui'
import { getClockSessionsForDate, getClockSessionsForRange, updateClockSession, createClockSessionForTeacher, deleteClockSession } from '@/app/actions/timeclock'
import type { ClockSessionWithTeacher } from '@/app/actions/timeclock'
import {
  buildEmployeeClockSummary,
  fmtDayLabel,
  fmtDuration,
  fmtMins,
  fmtTime,
  fmtTotalTime,
  type DayClockSummary,
} from './clockSessionsSummary'

function isoToTimeInput(iso: string): string {
  const d = new Date(iso)
  return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`
}

function buildISO(originalIso: string, timeInput: string): string {
  const d = new Date(originalIso)
  const [h, m] = timeInput.split(':').map(Number)
  d.setHours(h, m, 0, 0)
  return d.toISOString()
}

function getTodayStr() {
  const d = new Date()
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
}

function getMondayOfCurrentWeek() {
  const today = new Date()
  const day = today.getDay()
  const diff = day === 0 ? -6 : 1 - day
  const monday = new Date(today)
  monday.setDate(today.getDate() + diff)
  return `${monday.getFullYear()}-${String(monday.getMonth() + 1).padStart(2, '0')}-${String(monday.getDate()).padStart(2, '0')}`
}

function getLastWeekRange() {
  const today = new Date()
  const day = today.getDay()
  const diffToMonday = day === 0 ? -6 : 1 - day
  const thisMonday = new Date(today)
  thisMonday.setDate(today.getDate() + diffToMonday)
  const lastMonday = new Date(thisMonday)
  lastMonday.setDate(thisMonday.getDate() - 7)
  const lastSunday = new Date(lastMonday)
  lastSunday.setDate(lastMonday.getDate() + 6)
  const fmt = (d: Date) =>
    `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
  return { start: fmt(lastMonday), end: fmt(lastSunday) }
}

interface Props {
  initialSessions: ClockSessionWithTeacher[]
  initialDate: string
  teachers: Array<{ id: string; full_name: string | null }>
}

export function ClockSessionsTab({ initialSessions, initialDate, teachers }: Props) {
  const [mode, setMode] = useState<'day' | 'summary'>('day')

  // Day mode
  const [sessions, setSessions] = useState(initialSessions)
  const [selectedDate, setSelectedDate] = useState(initialDate)
  const [isDayPending, startDayTransition] = useTransition()

  // Edit state
  const [editingId, setEditingId] = useState<string | null>(null)
  const [editClockIn, setEditClockIn] = useState('')
  const [editClockOut, setEditClockOut] = useState('')
  const [editPending, startEditTransition] = useTransition()
  const [editError, setEditError] = useState<string | null>(null)

  // Delete state
  const [deletePending, startDeleteTransition] = useTransition()
  const [pendingDelete, setPendingDelete] = useState<ClockSessionWithTeacher | null>(null)
  const notify = useNotify()

  // Add session state
  const [showAddModal, setShowAddModal] = useState(false)
  const [addTeacherId, setAddTeacherId] = useState('')
  const [addDate, setAddDate] = useState(initialDate)
  const [addClockIn, setAddClockIn] = useState('09:00')
  const [addClockOut, setAddClockOut] = useState('17:00')
  const [addNote, setAddNote] = useState('')
  const [addError, setAddError] = useState<string | null>(null)
  const [addPending, startAddTransition] = useTransition()

  // Summary mode
  const [rangeStart, setRangeStart] = useState(getMondayOfCurrentWeek)
  const [rangeEnd, setRangeEnd] = useState(getTodayStr)
  const [rangeSessions, setRangeSessions] = useState<ClockSessionWithTeacher[]>([])
  const [isRangePending, startRangeTransition] = useTransition()
  const [rangeLoaded, setRangeLoaded] = useState(false)
  const [expandedEmployees, setExpandedEmployees] = useState<Set<string>>(new Set())

  function handleDateChange(date: string) {
    setSelectedDate(date)
    startDayTransition(async () => {
      const result = await getClockSessionsForDate(date)
      setSessions(result)
    })
  }

  function fetchRange(start: string, end: string) {
    startRangeTransition(async () => {
      const result = await getClockSessionsForRange(start, end)
      setRangeSessions(result)
      setExpandedEmployees(new Set())
      setRangeLoaded(true)
    })
  }

  useEffect(() => {
    if (mode === 'summary' && !rangeLoaded) {
      fetchRange(rangeStart, rangeEnd)
    }
  }, [mode])

  function handleRangeStartChange(date: string) {
    setRangeStart(date)
    fetchRange(date, rangeEnd)
  }

  function handleRangeEndChange(date: string) {
    setRangeEnd(date)
    fetchRange(rangeStart, date)
  }

  function applyThisWeek() {
    const start = getMondayOfCurrentWeek()
    const end = getTodayStr()
    setRangeStart(start)
    setRangeEnd(end)
    fetchRange(start, end)
  }

  function applyLastWeek() {
    const { start, end } = getLastWeekRange()
    setRangeStart(start)
    setRangeEnd(end)
    fetchRange(start, end)
  }

  function toggleExpand(teacherId: string) {
    setExpandedEmployees((prev) => {
      const next = new Set(prev)
      next.has(teacherId) ? next.delete(teacherId) : next.add(teacherId)
      return next
    })
  }

  // Per-employee aggregation for summary mode — includes byDay breakdown
  const employeeSummary = useMemo(
    () => buildEmployeeClockSummary(rangeSessions),
    [rangeSessions]
  )

  function openEmployeeReport(teacherId: string) {
    const params = new URLSearchParams({
      teacherId,
      start: rangeStart,
      end: rangeEnd,
    })
    window.open(`/admin/payroll/clock-sessions/report?${params.toString()}`, '_blank', 'noopener,noreferrer')
  }

  function renderDaySessionPanel(day: DayClockSummary) {
    return (
      <div className="overflow-x-auto rounded-[16px] bg-white tabular-nums ring-1 ring-[var(--sf-ink)]/[0.08]">
        <table className="w-full min-w-[340px] table-fixed text-left text-[13px]">
          <colgroup>
            <col className="w-[84px]" />
            <col className="w-[92px]" />
            <col className="w-[84px]" />
            <col />
          </colgroup>
          <thead>
            <tr className="border-b border-[var(--sf-ink)]/[0.06]">
              {['In', 'Out', 'Duration', 'Note'].map((label) => (
                <th key={label} scope="col" className="px-3 py-2 text-xs font-extrabold text-[var(--sf-soft)]">
                  {label}
                </th>
              ))}
            </tr>
          </thead>
          <tbody className="divide-y divide-[var(--sf-ink)]/[0.06]">
            {day.sessions.map((session, idx) => (
              <tr key={idx}>
                <td className="whitespace-nowrap px-3 py-2 font-semibold">{fmtTime(session.clock_in_at)}</td>
                <td className="whitespace-nowrap px-3 py-2">
                  {session.clock_out_at ? (
                    <span className="font-semibold">{fmtTime(session.clock_out_at)}</span>
                  ) : (
                    <StatusPill tint="mint" size="xs">Active</StatusPill>
                  )}
                </td>
                <td className="whitespace-nowrap px-3 py-2 text-[var(--sf-soft)]">
                  {fmtDuration(session.clock_in_at, session.clock_out_at)}
                </td>
                <td className={`px-3 py-2 ${session.note ? '' : 'text-[var(--sf-soft)]'}`}>
                  {session.note || '—'}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    )
  }

  const rangeTotalMins = employeeSummary.reduce((s, e) => s + e.totalMins, 0)
  const rangeTotalSessions = rangeSessions.length
  const rangeUniqueTeachers = employeeSummary.length
  const isMultiDay = rangeStart !== rangeEnd

  const uniqueTeachers = new Set(sessions.map((s) => s.teacher_id)).size
  const totalStr = fmtTotalTime(sessions)

  function startEdit(s: ClockSessionWithTeacher) {
    setEditingId(s.id)
    setEditClockIn(isoToTimeInput(s.clock_in_at))
    setEditClockOut(s.clock_out_at ? isoToTimeInput(s.clock_out_at) : '')
    setEditError(null)
  }

  function cancelEdit() {
    setEditingId(null)
    setEditError(null)
  }

  function saveEdit(s: ClockSessionWithTeacher) {
    const newClockIn = buildISO(s.clock_in_at, editClockIn)
    const newClockOut = editClockOut ? buildISO(s.clock_in_at, editClockOut) : null
    startEditTransition(async () => {
      const result = await updateClockSession(s.id, newClockIn, newClockOut)
      notify(result, {
        success: `Times updated · ${s.full_name ?? 'Employee'}`,
        error: `Couldn't update times · ${s.full_name ?? 'Employee'}`,
        retry: () => saveEdit(s),
      })
      if (result.error) {
        setEditError(result.error)
        return
      }
      setEditingId(null)
      setEditError(null)
      const refreshed = await getClockSessionsForDate(selectedDate)
      setSessions(refreshed)
    })
  }

  function handleDelete(s: ClockSessionWithTeacher) {
    setPendingDelete(s)
  }

  function runDelete(s: ClockSessionWithTeacher) {
    startDeleteTransition(async () => {
      const result = await deleteClockSession(s.id)
      notify(result, {
        success: `Session deleted · ${s.full_name ?? 'Employee'}`,
        error: `Couldn't delete session · ${s.full_name ?? 'Employee'}`,
        retry: () => runDelete(s),
      })
      setPendingDelete(null)
      if (result.error) {
        setEditError(result.error)
        return
      }
      setEditError(null)
      const refreshed = await getClockSessionsForDate(selectedDate)
      setSessions(refreshed)
    })
  }

  function openAddModal() {
    setAddDate(selectedDate)
    setAddTeacherId(teachers[0]?.id ?? '')
    setAddClockIn('09:00')
    setAddClockOut('17:00')
    setAddNote('')
    setAddError(null)
    setShowAddModal(true)
  }

  function submitAddSession() {
    if (!addTeacherId) { setAddError('Select an employee'); return }
    const clockInISO = new Date(`${addDate}T${addClockIn}:00`).toISOString()
    const clockOutISO = addClockOut ? new Date(`${addDate}T${addClockOut}:00`).toISOString() : null
    startAddTransition(async () => {
      const result = await createClockSessionForTeacher(addTeacherId, clockInISO, clockOutISO, addNote || null)
      const addName = teachers.find((t) => t.id === addTeacherId)?.full_name ?? 'Employee'
      notify(result, {
        success: `Session added · ${addName}`,
        error: `Couldn't add session · ${addName}`,
        retry: submitAddSession,
      })
      if (result.error) { setAddError(result.error); return }
      setShowAddModal(false)
      const refreshed = await getClockSessionsForDate(selectedDate)
      setSessions(refreshed)
    })
  }

  const thisWeekStart = getMondayOfCurrentWeek()
  const todayStr = getTodayStr()
  const lastWeek = getLastWeekRange()
  const isThisWeek = rangeStart === thisWeekStart && rangeEnd === todayStr
  const isLastWeek = rangeStart === lastWeek.start && rangeEnd === lastWeek.end

  const compactInput = `${inputCls} !min-h-10 !rounded-[14px] !px-3 !py-2 !text-sm`

  const activePill = (label: string = 'Active') => (
    <StatusPill tint="mint" size="xs" className="whitespace-nowrap">{label}</StatusPill>
  )

  const timeInput = (value: string, onChange: (v: string) => void, label: string) => (
    <input
      type="time"
      value={value}
      onChange={(e) => onChange(e.target.value)}
      aria-label={label}
      className={`${compactInput} !w-[124px]`}
    />
  )

  const sessionActions = (s: ClockSessionWithTeacher) => {
    const name = s.full_name ?? 'employee'
    return editingId === s.id ? (
      <span className="flex items-center gap-0.5" data-row-stop>
        <IconButton label={`Save · ${name}`} onClick={() => saveEdit(s)} busy={editPending}>
          <Check className="h-4 w-4" aria-hidden="true" />
        </IconButton>
        <IconButton label={`Cancel · ${name}`} onClick={cancelEdit} disabled={editPending}>
          <X className="h-4 w-4" aria-hidden="true" />
        </IconButton>
      </span>
    ) : (
      <span className="flex items-center gap-0.5" data-row-stop>
        <IconButton label={`Edit times · ${name}`} onClick={() => startEdit(s)} disabled={editingId !== null || deletePending}>
          <PencilIcon />
        </IconButton>
        <IconButton label={`Delete session · ${name}`} tone="coral" onClick={() => handleDelete(s)} disabled={editingId !== null || deletePending}>
          <TrashIcon />
        </IconButton>
      </span>
    )
  }

  const sessionColumns: DataColumn<ClockSessionWithTeacher>[] = [
    {
      key: 'teacher',
      label: 'Teacher',
      render: (s) => (
        <span className="flex min-w-0 items-center gap-2.5">
          <PersonAvatar id={s.teacher_id} name={s.full_name ?? '?'} src={s.profile_image_url} />
          <span className="truncate font-bold">{s.full_name ?? '—'}</span>
        </span>
      ),
    },
    {
      key: 'in',
      label: 'Clock In',
      width: '150px',
      render: (s) => editingId === s.id
        ? <span data-row-stop>{timeInput(editClockIn, setEditClockIn, `Clock In · ${s.full_name ?? ''}`)}</span>
        : <span className="tabular-nums">{fmtTime(s.clock_in_at)}</span>,
    },
    {
      key: 'out',
      label: 'Clock Out',
      width: '150px',
      render: (s) => editingId === s.id
        ? <span data-row-stop>{timeInput(editClockOut, setEditClockOut, `Clock Out · ${s.full_name ?? ''}`)}</span>
        : s.clock_out_at ? <span className="tabular-nums">{fmtTime(s.clock_out_at)}</span> : activePill(),
    },
    {
      key: 'duration',
      label: 'Duration',
      width: '110px',
      render: (s) => <span className="tabular-nums text-[var(--sf-soft)]">{editingId === s.id ? '—' : fmtDuration(s.clock_in_at, s.clock_out_at)}</span>,
    },
    {
      key: 'note',
      label: 'Note',
      width: '22%',
      render: (s) => <span className={s.note ? '' : 'text-[var(--sf-soft)]'}>{s.note || '—'}</span>,
    },
    { key: 'actions', label: 'Actions', hideLabel: true, width: '110px', render: sessionActions },
  ]

  const summaryGrid = 'md:grid-cols-[minmax(0,1fr)_120px_150px_110px_120px]'

  return (
    <div className="flex flex-col gap-4">
      {/* Header row with mode toggle */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        {mode === 'day' ? (
          <p className="text-sm font-semibold text-[var(--sf-soft)]">
            {sessions.length} session{sessions.length !== 1 ? 's' : ''} &middot; {uniqueTeachers} teacher{uniqueTeachers !== 1 ? 's' : ''} &middot; {totalStr} total
          </p>
        ) : (
          <p className="text-sm font-semibold text-[var(--sf-soft)]">
            {rangeTotalSessions} session{rangeTotalSessions !== 1 ? 's' : ''} &middot; {rangeUniqueTeachers} teacher{rangeUniqueTeachers !== 1 ? 's' : ''} &middot; {fmtMins(rangeTotalMins)} total
          </p>
        )}
        <div className="flex flex-wrap items-center gap-2">
          {mode === 'day' && (
            <>
              <input
                type="date"
                value={selectedDate}
                onChange={(e) => handleDateChange(e.target.value)}
                aria-label="Date"
                className={`${compactInput} !w-auto`}
              />
              <button type="button" onClick={openAddModal} className={btnInkSm}>
                <Plus className="h-4 w-4" aria-hidden="true" />
                Add Session
              </button>
            </>
          )}
          <Segmented
            label="Clock sessions view"
            value={mode}
            onChange={setMode}
            options={[
              { value: 'day', label: 'Day' },
              { value: 'summary', label: 'Summary' },
            ]}
          />
        </div>
      </div>

      {/* Day mode */}
      {mode === 'day' && (
        sessions.length === 0 ? (
          <EmptyState emoji="⏱️" title={isDayPending ? 'Loading…' : 'No sessions found for this date.'} />
        ) : (
          <div className={`flex flex-col gap-2 transition-opacity ${isDayPending ? 'opacity-50' : ''}`} aria-busy={isDayPending || undefined}>
            {editError && (
              <p role="alert" className="px-1 text-sm font-bold text-[var(--sf-coral-deep)]">{editError}</p>
            )}
            <DataTable
              caption="Clock sessions"
              columns={sessionColumns}
              rows={sessions}
              rowKey={(s) => s.id}
              rowLabel={(s) => s.full_name ?? '—'}
              cardsBelow="lg"
              renderCard={(s) => (
                <span className="flex min-w-0 flex-col gap-2">
                  <span className="flex min-w-0 items-center justify-between gap-2">
                    <span className="flex min-w-0 items-center gap-2.5">
                      <PersonAvatar id={s.teacher_id} name={s.full_name ?? '?'} src={s.profile_image_url} />
                      <span className="truncate text-[15px] font-extrabold">{s.full_name ?? '—'}</span>
                    </span>
                    {sessionActions(s)}
                  </span>
                  {editingId === s.id ? (
                    <span className="flex flex-wrap items-center gap-2" data-row-stop>
                      {timeInput(editClockIn, setEditClockIn, `Clock In · ${s.full_name ?? ''}`)}
                      <span className="text-sm text-[var(--sf-soft)]">→</span>
                      {timeInput(editClockOut, setEditClockOut, `Clock Out · ${s.full_name ?? ''}`)}
                    </span>
                  ) : (
                    <span className="flex flex-wrap items-center gap-x-2 gap-y-1 text-sm font-semibold">
                      <span className="tabular-nums">{fmtTime(s.clock_in_at)}</span>
                      <span className="text-[var(--sf-soft)]">→</span>
                      {s.clock_out_at ? <span className="tabular-nums">{fmtTime(s.clock_out_at)}</span> : activePill()}
                      <span className="tabular-nums text-[var(--sf-soft)]">· {fmtDuration(s.clock_in_at, s.clock_out_at)}</span>
                    </span>
                  )}
                  {s.note ? <span className="text-sm text-[var(--sf-soft)]">{s.note}</span> : null}
                </span>
              )}
            />
          </div>
        )
      )}

      {/* Add session sheet */}
      <AdminSheet
        isOpen={showAddModal}
        onClose={() => setShowAddModal(false)}
        title="Add Time Session"
        icon="⏱️"
        footer={
          <div className="flex gap-2">
            <button type="button" onClick={() => setShowAddModal(false)} disabled={addPending} className={`${btnGhostSm} flex-1 !min-h-[52px]`}>
              Cancel
            </button>
            <button type="submit" form="clock-add-session" disabled={addPending} className={`${btnSheetPrimary} flex-1`}>
              {addPending ? 'Saving…' : 'Save Session'}
            </button>
          </div>
        }
      >
        <form
          id="clock-add-session"
          className="flex flex-col gap-4"
          onSubmit={(e) => {
            e.preventDefault()
            submitAddSession()
          }}
        >
          <SelectField
            label="Employee"
            value={addTeacherId}
            onChange={setAddTeacherId}
            placeholder="Select employee…"
            options={[...teachers]
              .sort((a, b) => (a.full_name ?? '').localeCompare(b.full_name ?? ''))
              .map((t) => ({ value: t.id, label: t.full_name ?? t.id }))}
          />
          <TextField label="Date" type="date" value={addDate} onChange={setAddDate} />
          <div className="grid grid-cols-2 gap-3">
            <TextField label="Clock In" type="time" value={addClockIn} onChange={setAddClockIn} />
            <TextField label="Clock Out" optional type="time" value={addClockOut} onChange={setAddClockOut} />
          </div>
          <TextField label="Note" optional value={addNote} onChange={setAddNote} placeholder="e.g. makeup shift" />
          {addError && (
            <p role="alert" className="text-sm font-bold text-[var(--sf-coral-deep)]">{addError}</p>
          )}
        </form>
      </AdminSheet>

      <AdminConfirm
        open={pendingDelete !== null}
        onClose={() => setPendingDelete(null)}
        onConfirm={() => pendingDelete && runDelete(pendingDelete)}
        title={
          pendingDelete?.clock_out_at
            ? `Delete this session for ${pendingDelete?.full_name ?? 'this employee'}?`
            : `Delete this active session for ${pendingDelete?.full_name ?? 'this employee'}?`
        }
        body={pendingDelete && !pendingDelete.clock_out_at ? 'They will appear clocked out.' : undefined}
        confirmLabel="Delete"
        busyLabel="Deleting…"
        busy={deletePending}
        tone="danger"
      />

      {/* Summary mode */}
      {mode === 'summary' && (
        <div className="flex flex-col gap-4">
          {/* Date range controls */}
          <div className="flex flex-wrap items-center gap-3">
            <FilterChips
              options={[
                { value: 'this', label: 'This Week' },
                { value: 'last', label: 'Last Week' },
              ]}
              isActive={(v) => (v === 'this' ? isThisWeek : isLastWeek)}
              onToggle={(v) => (v === 'this' ? applyThisWeek() : applyLastWeek())}
            />
            <div className="flex flex-wrap items-center gap-2">
              <input
                type="date"
                value={rangeStart}
                onChange={(e) => handleRangeStartChange(e.target.value)}
                aria-label="Start date"
                className={`${compactInput} !w-auto`}
              />
              <span className="text-sm font-semibold text-[var(--sf-soft)]">to</span>
              <input
                type="date"
                value={rangeEnd}
                min={rangeStart}
                onChange={(e) => handleRangeEndChange(e.target.value)}
                aria-label="End date"
                className={`${compactInput} !w-auto`}
              />
            </div>
          </div>

          {/* Summary table */}
          {isRangePending ? (
            <p className="flex items-center justify-center gap-2 py-12 text-sm font-semibold text-[var(--sf-soft)]" role="status">
              <Spinner /> Loading…
            </p>
          ) : employeeSummary.length === 0 ? (
            <EmptyState emoji="⏱️" title="No sessions found for this date range." />
          ) : (
            <div className="overflow-hidden rounded-[24px] bg-white shadow-[0_4px_0_0_rgba(43,42,38,0.06)] ring-1 ring-[var(--sf-ink)]/[0.06]">
              <div className={`hidden gap-3 border-b border-[var(--sf-ink)]/[0.06] px-5 py-3 text-xs font-extrabold text-[var(--sf-soft)] md:grid ${summaryGrid}`} aria-hidden="true">
                <span>Employee</span>
                <span>Total Hours</span>
                <span>Sessions</span>
                <span>Notes</span>
                <span />
              </div>
              <ul className="divide-y divide-[var(--sf-ink)]/[0.06]">
                {employeeSummary.map((e) => {
                  const isExpanded = expandedEmployees.has(e.teacher_id)
                  const sortedDays = [...e.byDay.entries()].sort(([a], [b]) => a.localeCompare(b))
                  const nameBlock = (
                    <span className="flex min-w-0 items-center gap-2.5">
                      {isMultiDay && (
                        <span className="shrink-0 text-[var(--sf-soft)]" aria-hidden="true">
                          {isExpanded ? <ChevronDown className="h-4 w-4" /> : <ChevronRight className="h-4 w-4" />}
                        </span>
                      )}
                      <PersonAvatar id={e.teacher_id} name={e.full_name ?? '?'} src={e.profile_image_url} />
                      <span className="min-w-0">
                        <span className="block truncate font-extrabold">{e.full_name ?? '—'}</span>
                        <span className="block text-xs font-bold text-[var(--sf-soft)] md:hidden">
                          {fmtMins(e.totalMins)} · {e.sessionCount} session{e.sessionCount !== 1 ? 's' : ''}
                          {e.activeCount > 0 ? ` · ${e.activeCount} active` : ''}
                          {e.noteCount > 0 ? ` · ${e.noteCount} note${e.noteCount !== 1 ? 's' : ''}` : ''}
                        </span>
                      </span>
                    </span>
                  )
                  return (
                    <li key={e.teacher_id}>
                      <div className={`relative grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3 px-4 py-3 md:px-5 ${summaryGrid} ${isMultiDay ? 'hover:bg-[var(--sf-cream)]' : ''} ${isExpanded ? 'bg-[var(--sf-cream)]' : ''}`}>
                        {isMultiDay ? (
                          <button
                            type="button"
                            onClick={() => toggleExpand(e.teacher_id)}
                            aria-expanded={isExpanded}
                            className="min-w-0 cursor-pointer text-left after:absolute after:inset-0 after:content-[''] focus-visible:outline-none focus-visible:after:rounded-[18px] focus-visible:after:ring-4 focus-visible:after:ring-[var(--sf-sky)]"
                          >
                            {nameBlock}
                          </button>
                        ) : (
                          nameBlock
                        )}
                        <span className="hidden font-extrabold tabular-nums md:block">{fmtMins(e.totalMins)}</span>
                        <span className="hidden items-center gap-1.5 tabular-nums text-[var(--sf-soft)] md:flex">
                          {e.sessionCount}
                          {e.activeCount > 0 && activePill(`${e.activeCount} active`)}
                        </span>
                        <span className="hidden md:block">
                          {e.noteCount > 0 ? (
                            <StatusPill tint="sky" size="xs" className="whitespace-nowrap">
                              {e.noteCount} note{e.noteCount !== 1 ? 's' : ''}
                            </StatusPill>
                          ) : (
                            <span className="text-[var(--sf-soft)]">—</span>
                          )}
                        </span>
                        <span className="relative z-[1] justify-self-end">
                          <button
                            type="button"
                            onClick={(ev) => {
                              ev.stopPropagation()
                              openEmployeeReport(e.teacher_id)
                            }}
                            className={btnGhostSm}
                            title="Open shareable report in new tab"
                          >
                            <FileText className="h-4 w-4" aria-hidden="true" />
                            Report
                          </button>
                        </span>
                      </div>

                      {/* Day breakdown */}
                      {isExpanded && (
                        <ul className="flex flex-col gap-3 bg-[var(--sf-cream)] px-4 pb-4 md:pl-[68px] md:pr-5">
                          {sortedDays.map(([date, day]) => {
                            const notes = day.sessions.filter((s) => s.note).length
                            return (
                              <li key={`${e.teacher_id}-${date}`} className="flex flex-col gap-2">
                                <p className="flex flex-wrap items-center gap-x-3 gap-y-1 text-sm">
                                  <span className="font-extrabold">{fmtDayLabel(date)}</span>
                                  <span className={`tabular-nums ${day.mins > 0 ? 'font-bold' : 'text-[var(--sf-soft)]'}`}>
                                    {day.mins > 0 ? fmtMins(day.mins) : '—'}
                                  </span>
                                  <span className="flex items-center gap-1.5 tabular-nums text-[var(--sf-soft)]">
                                    {day.sessionCount}
                                    {day.activeCount > 0 && activePill(`${day.activeCount} active`)}
                                  </span>
                                  {notes > 0 ? (
                                    <span className="text-xs font-bold text-[var(--sf-soft)]">{notes} note{notes !== 1 ? 's' : ''}</span>
                                  ) : null}
                                </p>
                                {renderDaySessionPanel(day)}
                              </li>
                            )
                          })}
                        </ul>
                      )}
                    </li>
                  )
                })}
              </ul>

              {/* Totals footer row */}
              <div className={`grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3 border-t border-[var(--sf-ink)]/[0.08] bg-[var(--sf-mint)]/50 px-4 py-3 text-sm md:px-5 ${summaryGrid}`}>
                <span className="font-extrabold text-[var(--sf-soft)]">Total</span>
                <span className="font-extrabold tabular-nums">
                  {fmtMins(rangeTotalMins)}
                  <span className="font-semibold text-[var(--sf-soft)] md:hidden"> · {rangeTotalSessions}</span>
                </span>
                <span className="hidden font-extrabold tabular-nums md:block">{rangeTotalSessions}</span>
                <span className="hidden text-[var(--sf-soft)] md:block">—</span>
                <span className="hidden text-[var(--sf-soft)] md:block">—</span>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  )
}
