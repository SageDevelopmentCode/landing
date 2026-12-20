'use client'

import { useState, useMemo, useTransition } from 'react'
import { Check, DollarSign, Save } from 'lucide-react'
import AdminSheet from '../_garden/AdminSheet'
import { SheetSection } from '../_garden/sheetParts'
import { DataTable, type DataColumn } from '../_garden/table'
import { FilterBar, FilterChips, SearchField } from '../_garden/filters'
import { StatusPill, PAYMENT_STATUS_TINT, tintFor } from '../_garden/status'
import { PersonAvatar } from '../_garden/avatar'
import { useNotify } from '../_garden/feedback'
import { gardenColors as colors } from '../_garden/tokens'
import { PillTabs } from '@/app/parent/_garden/tabs'
import { EmptyState } from '@/app/parent/_garden/states'
import { TextArea, inputCls } from '@/app/parent/_garden/fields'
import { Spinner, btnGhostSm, btnSageSm, btnSheetPrimary } from '@/app/parent/_garden/ui'
import {
  approvePaystub,
  markPaystubPaid,
  updatePaystubNote,
  setTeacherHourlyRate,
} from '@/app/actions/paystubs'
import type { PaystubWithTeacher } from '@/app/actions/paystubs'
import { TeacherOverviewTab } from './TeacherOverviewTab'
import { PayPeriodHoursTab } from './PayPeriodHoursTab'
import { EmployeeCodesTab } from './EmployeeCodesTab'
import type { TeacherWithCode } from './EmployeeCodesTab'
import { ClockSessionsTab } from './ClockSessionsTab'
import type { ClockSessionWithTeacher } from '@/app/actions/timeclock'

export type TeacherRate = {
  id: string
  full_name: string | null
  email: string
  hourly_rate: number | null
  employee_code?: string | null
}

interface Props {
  paystubs: PaystubWithTeacher[]
  teachers: TeacherRate[]
  clockSessions: ClockSessionWithTeacher[]
  clockSessionsDate: string
}

export const STATUS_CFG = {
  pending:  { label: 'Pending',  color: colors.warning,  bg: colors.warningBg,  border: colors.warningBorder },
  approved: { label: 'Approved', color: colors.info,     bg: colors.infoBg,     border: colors.infoBorder },
  paid:     { label: 'Paid',     color: colors.success,  bg: colors.successBg,  border: colors.successBorder },
} as const

export function fmtDate(iso: string) {
  return new Date(iso + 'T00:00:00').toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })
}

export function fmtMoney(n: number) {
  return n.toLocaleString('en-US', { style: 'currency', currency: 'USD' })
}

export function fmtTs(iso: string) {
  return new Date(iso).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })
}

export function formatHours(h: number) {
  const hrs = Math.floor(h)
  const mins = Math.round((h - hrs) * 60)
  if (hrs === 0) return `${mins}m`
  if (mins === 0) return `${hrs}h`
  return `${hrs}h ${mins}m`
}

export function StatusBadge({ status }: { status: 'pending' | 'approved' | 'paid' }) {
  const cfg = STATUS_CFG[status]
  return (
    <StatusPill tint={tintFor(PAYMENT_STATUS_TINT, status, 'butter')} size="xs" className="whitespace-nowrap">
      {cfg.label}
    </StatusPill>
  )
}

// ─── Detail Sidebar ───────────────────────────────────────────────────────────

function PaystubDetailSidebar({
  stub: openStub,
  onClose,
  onApprove,
  onMarkPaid,
}: {
  stub: PaystubWithTeacher | null
  onClose: () => void
  onApprove: (id: string, note: string) => void
  onMarkPaid: (id: string, note: string) => void
}) {
  // Keep the last paystub on screen while the sheet animates closed (and returns focus).
  const [stub, setStub] = useState(openStub)
  const [note, setNote] = useState(openStub?.admin_note ?? '')
  if (openStub && openStub !== stub) {
    if (openStub.id !== stub?.id) setNote(openStub.admin_note ?? '')
    setStub(openStub)
  }
  const [saving, setSaving] = useState(false)
  const [isPending, startTransition] = useTransition()
  const notify = useNotify()

  // Reset note when stub changes
  const currentNote = stub?.admin_note ?? ''

  function handleNoteBlur() {
    if (!stub || note === currentNote) return
    setSaving(true)
    startTransition(async () => {
      const result = await updatePaystubNote(stub.id, note)
      notify(result, {
        success: `Note saved · ${stub.teacher_name ?? 'Paystub'}`,
        error: `Couldn't save note · ${stub.teacher_name ?? 'Paystub'}`,
        retry: handleNoteBlur,
      })
      setSaving(false)
    })
  }

  if (!stub) return null

  const footer = (
    <div className="flex gap-2">
      {stub.status === 'pending' && (
        <button
          type="button"
          disabled={isPending}
          onClick={() => onApprove(stub.id, note)}
          className={`${btnSheetPrimary} flex-1`}
        >
          <Check className="h-4 w-4" aria-hidden="true" />
          Approve
        </button>
      )}
      {stub.status === 'approved' && (
        <button
          type="button"
          disabled={isPending}
          onClick={() => onMarkPaid(stub.id, note)}
          className={`${btnSheetPrimary} flex-1`}
        >
          <DollarSign className="h-4 w-4" aria-hidden="true" />
          Mark as Paid
        </button>
      )}
      {stub.status === 'paid' && (
        <div className="flex min-h-[52px] flex-1 items-center justify-center gap-1.5 rounded-full bg-[var(--sf-mint)] text-sm font-extrabold text-[var(--sf-sage-deep)]">
          <Check className="h-4 w-4" aria-hidden="true" />
          Paid
        </div>
      )}
    </div>
  )

  return (
    <AdminSheet
      isOpen={!!openStub}
      onClose={onClose}
      title="Paystub Detail"
      icon="💵"
      note={`${stub.teacher_name ?? '—'} · ${fmtMoney(stub.gross_pay)}`}
      footer={footer}
    >
      <div className="flex flex-col gap-3">
        {/* Teacher */}
        <SheetSection title="Teacher">
          <div className="flex min-w-0 items-center gap-3">
            <PersonAvatar id={stub.teacher_id} name={stub.teacher_name ?? stub.teacher_email ?? '?'} />
            <div className="min-w-0">
              <p className="truncate text-[15px] font-extrabold">{stub.teacher_name ?? '—'}</p>
              <p className="truncate text-sm font-semibold text-[var(--sf-soft)]">{stub.teacher_email ?? '—'}</p>
            </div>
          </div>
        </SheetSection>

        {/* Period + Status */}
        <SheetSection title="Pay Period">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="text-[15px] font-semibold">{fmtDate(stub.period_start)} – {fmtDate(stub.period_end)}</p>
            <span className="flex items-center gap-2">
              <span className="sr-only">Status</span>
              <StatusBadge status={stub.status} />
            </span>
          </div>
        </SheetSection>

        {/* Financials */}
        <SheetSection title="Summary">
          <dl className="flex flex-col divide-y divide-[var(--sf-ink)]/[0.06]">
            {[
              ['Hours Worked', formatHours(stub.total_hours)],
              ['Hourly Rate', `$${stub.hourly_rate_snapshot}/hr`],
              ['Gross Pay', fmtMoney(stub.gross_pay)],
            ].map(([label, value]) => (
              <div key={label} className="flex items-center justify-between gap-3 py-2">
                <dt className="text-sm text-[var(--sf-soft)]">{label}</dt>
                <dd className="text-sm font-extrabold tabular-nums">{value}</dd>
              </div>
            ))}
          </dl>
        </SheetSection>

        {/* Timestamps */}
        <SheetSection title="Timeline">
          <dl className="flex flex-col gap-1.5 text-sm">
            <div className="flex justify-between gap-3">
              <dt className="text-[var(--sf-soft)]">Submitted</dt>
              <dd className="font-semibold">{fmtTs(stub.submitted_at)}</dd>
            </div>
            {stub.approved_at && (
              <div className="flex justify-between gap-3">
                <dt className="text-[var(--sf-soft)]">Approved</dt>
                <dd className="font-semibold">{fmtTs(stub.approved_at)}</dd>
              </div>
            )}
            {stub.paid_at && (
              <div className="flex justify-between gap-3">
                <dt className="text-[var(--sf-soft)]">Paid</dt>
                <dd className="font-semibold">{fmtTs(stub.paid_at)}</dd>
              </div>
            )}
          </dl>
        </SheetSection>

        {/* Admin note */}
        <SheetSection
          title={<>Admin Note {saving && <span className="font-semibold text-[var(--sf-soft)]">(saving…)</span>}</>}
        >
          <div onBlur={handleNoteBlur}>
            <TextArea
              label={<span className="sr-only">Admin Note</span>}
              value={note}
              onChange={setNote}
              rows={3}
              placeholder="Add a note visible to the teacher…"
            />
          </div>
        </SheetSection>
      </div>
    </AdminSheet>
  )
}

// ─── Teacher Rates Tab ────────────────────────────────────────────────────────

function TeacherRatesTab({ teachers: initial }: { teachers: TeacherRate[] }) {
  const [teachers, setTeachers] = useState(initial)
  const [rates, setRates] = useState<Record<string, string>>(
    Object.fromEntries(initial.map((t) => [t.id, t.hourly_rate != null ? String(t.hourly_rate) : '']))
  )
  const [saving, setSaving] = useState<Record<string, boolean>>({})
  const [saved, setSaved] = useState<Record<string, boolean>>({})
  const [errors, setErrors] = useState<Record<string, string>>({})
  const notify = useNotify()

  async function handleSave(teacherId: string) {
    const rateStr = rates[teacherId]
    const rate = parseFloat(rateStr)
    if (isNaN(rate) || rate <= 0) {
      setErrors((e) => ({ ...e, [teacherId]: 'Enter a valid rate > 0' }))
      return
    }
    const name = teachers.find((t) => t.id === teacherId)?.full_name ?? 'Teacher'
    setErrors((e) => ({ ...e, [teacherId]: '' }))
    setSaving((s) => ({ ...s, [teacherId]: true }))
    const result = await setTeacherHourlyRate(teacherId, rate)
    setSaving((s) => ({ ...s, [teacherId]: false }))
    notify(result, {
      success: `Rate saved · ${name}`,
      successMessage: `$${rate}/hr`,
      error: `Couldn't save rate · ${name}`,
      retry: () => handleSave(teacherId),
    })
    if (result.error) {
      setErrors((e) => ({ ...e, [teacherId]: result.error! }))
    } else {
      setSaved((s) => ({ ...s, [teacherId]: true }))
      setTeachers((prev) => prev.map((t) => t.id === teacherId ? { ...t, hourly_rate: rate } : t))
      setTimeout(() => setSaved((s) => ({ ...s, [teacherId]: false })), 2000)
    }
  }

  const rateInput = (t: TeacherRate) => (
    <span className="flex flex-wrap items-center gap-2" data-row-stop>
      <span className="relative">
        <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-sm font-bold text-[var(--sf-soft)]">$</span>
        <input
          type="number"
          min="0"
          step="0.01"
          inputMode="decimal"
          value={rates[t.id] ?? ''}
          onChange={(e) => setRates((r) => ({ ...r, [t.id]: e.target.value }))}
          onKeyDown={(e) => {
            if (e.key === 'Enter') handleSave(t.id)
          }}
          aria-label={`Hourly rate · ${t.full_name ?? t.email}`}
          aria-invalid={!!errors[t.id] || undefined}
          className={`${inputCls} !w-28 !pl-7`}
          placeholder="0.00"
        />
      </span>
      {errors[t.id] && (
        <span role="alert" className="text-xs font-bold text-[var(--sf-coral-deep)]">{errors[t.id]}</span>
      )}
    </span>
  )

  const saveButton = (t: TeacherRate) => (
    <button
      type="button"
      onClick={() => handleSave(t.id)}
      disabled={saving[t.id]}
      data-row-stop
      className={saved[t.id] ? btnGhostSm : btnSageSm}
    >
      {saving[t.id] ? <Spinner /> : saved[t.id] ? <Check className="h-4 w-4" aria-hidden="true" /> : <Save className="h-4 w-4" aria-hidden="true" />}
      {saving[t.id] ? 'Saving…' : saved[t.id] ? 'Saved' : 'Save'}
    </button>
  )

  const columns: DataColumn<TeacherRate>[] = [
    { key: 'teacher', label: 'Teacher', width: '26%', render: (t) => <span className="font-bold">{t.full_name ?? '—'}</span> },
    { key: 'email', label: 'Email', render: (t) => <span className="block truncate text-[var(--sf-soft)]">{t.email}</span> },
    { key: 'rate', label: 'Hourly Rate', width: '30%', render: rateInput },
    { key: 'save', label: 'Save', hideLabel: true, width: '120px', render: saveButton },
  ]

  return (
    <DataTable
      caption="Teacher rates"
      columns={columns}
      rows={teachers}
      rowKey={(t) => t.id}
      rowLabel={(t) => t.full_name ?? t.email}
      renderCard={(t) => (
        <span className="flex min-w-0 flex-col gap-2.5">
          <span className="min-w-0">
            <span className="block truncate text-[15px] font-extrabold">{t.full_name ?? '—'}</span>
            <span className="block truncate text-sm font-semibold text-[var(--sf-soft)]">{t.email}</span>
          </span>
          <span className="flex flex-wrap items-center justify-between gap-2">
            {rateInput(t)}
            {saveButton(t)}
          </span>
        </span>
      )}
    />
  )
}

// ─── Main PayrollClient ───────────────────────────────────────────────────────

type PayrollTab = 'paystubs' | 'overview' | 'periods' | 'rates' | 'codes' | 'clock-sessions'

export function PayrollClient({ paystubs: initial, teachers, clockSessions, clockSessionsDate }: Props) {
  const [paystubs, setPaystubs] = useState<PaystubWithTeacher[]>(initial)
  const [tab, setTab] = useState<PayrollTab>('paystubs')
  const [search, setSearch] = useState('')
  const [filterStatus, setFilterStatus] = useState<string>('all')
  const [selectedStub, setSelectedStub] = useState<PaystubWithTeacher | null>(null)
  const [isPending, startTransition] = useTransition()
  const notify = useNotify()

  const filtered = useMemo(() => {
    return paystubs.filter((s) => {
      const matchSearch = !search || (s.teacher_name ?? '').toLowerCase().includes(search.toLowerCase())
      const matchStatus = filterStatus === 'all' || s.status === filterStatus
      return matchSearch && matchStatus
    })
  }, [paystubs, search, filterStatus])

  function handleApprove(id: string, note: string) {
    const name = paystubs.find((s) => s.id === id)?.teacher_name ?? 'Paystub'
    startTransition(async () => {
      const result = await approvePaystub(id, note || undefined)
      notify(result, {
        success: `Paystub approved · ${name}`,
        error: `Couldn't approve · ${name}`,
        retry: () => handleApprove(id, note),
      })
      if (!result.error) {
        const now = new Date().toISOString()
        setPaystubs((prev) =>
          prev.map((s) => s.id === id ? { ...s, status: 'approved', approved_at: now, admin_note: note || s.admin_note } : s)
        )
        setSelectedStub((s) => s?.id === id ? { ...s, status: 'approved', approved_at: now, admin_note: note || s.admin_note } : s)
      }
    })
  }

  function handleMarkPaid(id: string, note: string) {
    const name = paystubs.find((s) => s.id === id)?.teacher_name ?? 'Paystub'
    startTransition(async () => {
      const result = await markPaystubPaid(id, note || undefined)
      notify(result, {
        success: `Marked paid · ${name}`,
        error: `Couldn't mark paid · ${name}`,
        retry: () => handleMarkPaid(id, note),
      })
      if (!result.error) {
        const now = new Date().toISOString()
        setPaystubs((prev) =>
          prev.map((s) => s.id === id ? { ...s, status: 'paid', paid_at: now, admin_note: note || s.admin_note } : s)
        )
        setSelectedStub((s) => s?.id === id ? { ...s, status: 'paid', paid_at: now, admin_note: note || s.admin_note } : s)
      }
    })
  }

  const rowAction = (stub: PaystubWithTeacher) => (
    <span className="flex gap-1.5" data-row-stop>
      {stub.status === 'pending' && (
        <button
          type="button"
          disabled={isPending}
          onClick={() => handleApprove(stub.id, stub.admin_note ?? '')}
          className={btnGhostSm}
          aria-label={`Approve · ${stub.teacher_name ?? 'paystub'}`}
        >
          Approve
        </button>
      )}
      {stub.status === 'approved' && (
        <button
          type="button"
          disabled={isPending}
          onClick={() => handleMarkPaid(stub.id, stub.admin_note ?? '')}
          className={btnSageSm}
          aria-label={`Mark Paid · ${stub.teacher_name ?? 'paystub'}`}
        >
          Mark Paid
        </button>
      )}
    </span>
  )

  const columns: DataColumn<PaystubWithTeacher>[] = [
    { key: 'teacher', label: 'Teacher', render: (s) => <span className="block truncate font-bold">{s.teacher_name ?? '—'}</span> },
    {
      key: 'period',
      label: 'Period',
      width: '22%',
      render: (s) => <span className="text-[13px] text-[var(--sf-soft)]">{fmtDate(s.period_start)} – {fmtDate(s.period_end)}</span>,
    },
    { key: 'hours', label: 'Hours', width: '8%', render: (s) => <span className="tabular-nums">{formatHours(s.total_hours)}</span> },
    { key: 'rate', label: 'Rate', width: '8%', render: (s) => <span className="tabular-nums text-[var(--sf-soft)]">${s.hourly_rate_snapshot}/hr</span> },
    { key: 'gross', label: 'Gross Pay', width: '11%', render: (s) => <span className="font-extrabold tabular-nums">{fmtMoney(s.gross_pay)}</span> },
    { key: 'status', label: 'Status', width: '10%', render: (s) => <StatusBadge status={s.status} /> },
    { key: 'submitted', label: 'Submitted', width: '11%', render: (s) => <span className="whitespace-nowrap text-[var(--sf-soft)]">{fmtTs(s.submitted_at)}</span> },
    { key: 'actions', label: 'Actions', width: '120px', render: rowAction },
  ]

  const statusOptions = (['pending', 'approved', 'paid'] as const).map((s) => ({
    value: s,
    label: STATUS_CFG[s].label,
    tint: PAYMENT_STATUS_TINT[s],
  }))

  return (
    <div className="flex flex-col gap-5">
      {/* Tabs */}
      <PillTabs
        label="Payroll sections"
        value={tab}
        onChange={setTab}
        options={[
          { value: 'paystubs', label: 'Paystubs' },
          { value: 'overview', label: 'Teacher Overview' },
          { value: 'periods', label: 'Pay Period Hours' },
          { value: 'rates', label: 'Teacher Rates' },
          { value: 'codes', label: 'Employee Codes' },
          { value: 'clock-sessions', label: 'Clock Sessions' },
        ]}
      />

      <div role="tabpanel" className="min-w-0">
        {tab === 'paystubs' && (
          <div className="flex flex-col gap-4">
            {/* Filters */}
            <FilterBar
              search={<SearchField value={search} onChange={setSearch} placeholder="Search teacher…" label="Search teacher" />}
              activeCount={filterStatus === 'all' ? 0 : 1}
              resultCount={filtered.length}
              resultNoun="paystubs"
              onClear={() => {
                setSearch('')
                setFilterStatus('all')
              }}
            >
              <FilterChips
                label="Status"
                options={statusOptions}
                isActive={(v) => filterStatus === v}
                onToggle={(v) => setFilterStatus(filterStatus === v ? 'all' : v)}
                onClear={() => setFilterStatus('all')}
                clearLabel="All"
              />
            </FilterBar>

            {filtered.length === 0 ? (
              <EmptyState emoji="💵" title="No paystubs found." />
            ) : (
              <DataTable
                caption="Paystubs"
                columns={columns}
                rows={filtered}
                rowKey={(s) => s.id}
                rowLabel={(s) => `Open paystub · ${s.teacher_name ?? '—'}`}
                onRowClick={(s) => setSelectedStub(s)}
                activeKey={selectedStub?.id ?? null}
                cardsBelow="lg"
                renderCard={(s) => (
                  <span className="flex min-w-0 flex-col gap-2">
                    <span className="flex min-w-0 items-start justify-between gap-3">
                      <span className="min-w-0">
                        <span className="block truncate text-[15px] font-extrabold">{s.teacher_name ?? '—'}</span>
                        <span className="block truncate text-sm font-semibold text-[var(--sf-soft)]">
                          {fmtDate(s.period_start)} – {fmtDate(s.period_end)}
                        </span>
                      </span>
                      <span className="shrink-0 text-[15px] font-extrabold tabular-nums">{fmtMoney(s.gross_pay)}</span>
                    </span>
                    <span className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs font-bold text-[var(--sf-soft)]">
                      <StatusBadge status={s.status} />
                      <span>{formatHours(s.total_hours)} · ${s.hourly_rate_snapshot}/hr</span>
                      <span>Submitted {fmtTs(s.submitted_at)}</span>
                    </span>
                    {s.status !== 'paid' ? <span className="relative z-[1] self-start">{rowAction(s)}</span> : null}
                  </span>
                )}
              />
            )}

            <PaystubDetailSidebar
              stub={selectedStub}
              onClose={() => setSelectedStub(null)}
              onApprove={handleApprove}
              onMarkPaid={handleMarkPaid}
            />
          </div>
        )}

        {tab === 'overview' && <TeacherOverviewTab paystubs={paystubs} teachers={teachers} />}
        {tab === 'periods'  && <PayPeriodHoursTab paystubs={paystubs} />}
        {tab === 'rates'    && <TeacherRatesTab teachers={teachers} />}
        {tab === 'codes'          && <EmployeeCodesTab teachers={teachers as TeacherWithCode[]} />}
        {tab === 'clock-sessions' && <ClockSessionsTab initialSessions={clockSessions} initialDate={clockSessionsDate} teachers={teachers} />}
      </div>
    </div>
  )
}
