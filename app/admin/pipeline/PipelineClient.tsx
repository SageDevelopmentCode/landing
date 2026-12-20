'use client'

import { useState, useMemo } from 'react'
import { DataTable, type DataColumn } from '../_garden/table'
import { FilterBar, FilterChips, SearchField, StatTiles } from '../_garden/filters'
import { EMAIL_SEND_TINT, StatusPill, tintFor } from '../_garden/status'
import { PersonAvatar } from '../_garden/avatar'
import { EmptyState } from '@/app/parent/_garden/states'
import { TransactionSidebar } from './TransactionSidebar'

type Transaction = {
  id: string
  stripe_session_id: string
  payment_type: string
  status: string
  amount_cents: number
  payer_email: string | null
  payer_name: string | null
  application_id: string | null
  parent_id: string | null
  metadata: Record<string, unknown> | null
  created_at: string
}

type EmailLog = {
  id: string
  application_id: string | null
  to_address: string
  subject: string
  status: 'success' | 'error'
  error_message: string | null
  sent_at: string
}

type PipelineRow = {
  tx: Transaction
  email: EmailLog | null
  emailStatus: 'sent' | 'error' | 'missing'
}

const PAYMENT_TYPE_LABELS: Record<string, string> = {
  registration_fee: 'Registration Fee',
  summer_tuition: 'Summer Tuition',
  aftercare_tuition: 'Aftercare',
  fun_friday_tuition: 'Fun Friday',
  homeschool_dropin: 'Homeschool Drop-In',
  shadow_day_fee: 'Shadow Day',
  beach_bash_fee: 'Beach Bash',
  custom_tuition: 'Custom Tuition',
  school_year_tuition: 'School Year Tuition',
  supply_fee: 'Supply Fee',
  one_time_payment: 'One-Time Payment',
  donation: 'Donation',
}

const DATE_RANGES = [
  { label: '7d', days: 7 },
  { label: '30d', days: 30 },
  { label: '90d', days: 90 },
  { label: 'All', days: Infinity },
]

function formatUSD(cents: number) {
  return `$${(cents / 100).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`
}

function formatDate(iso: string) {
  return new Date(iso).toLocaleString('en-US', {
    month: 'short', day: 'numeric', year: 'numeric',
    hour: 'numeric', minute: '2-digit',
  })
}

const EMAIL_STATUS_LABEL: Record<PipelineRow['emailStatus'], string> = {
  sent: '✓ Sent',
  error: '✕ Error',
  missing: '⚠ Missing',
}

function EmailStatusPill({ status }: { status: PipelineRow['emailStatus'] }) {
  return (
    <StatusPill tint={tintFor(EMAIL_SEND_TINT, status, 'butter')} size="xs" className="whitespace-nowrap">
      {EMAIL_STATUS_LABEL[status]}
    </StatusPill>
  )
}

function emailDetail(row: PipelineRow) {
  return row.email?.status === 'error' ? row.email.error_message ?? 'Error' :
    row.email?.subject ?? (row.emailStatus === 'missing' ? 'No email log found' : '—')
}

const typeLabel = (t: string) => PAYMENT_TYPE_LABELS[t] ?? t

const COLUMNS: DataColumn<PipelineRow>[] = [
  {
    key: 'date',
    label: 'Date',
    width: '15%',
    render: (r) => <span className="text-[13px] font-semibold text-[var(--sf-soft)]">{formatDate(r.tx.created_at)}</span>,
  },
  {
    key: 'parent',
    label: 'Parent',
    width: '24%',
    render: (r) => (
      <span className="flex min-w-0 items-center gap-2.5">
        <PersonAvatar id={r.tx.payer_email ?? r.tx.id} name={r.tx.payer_name} />
        <span className="min-w-0">
          <span className="block truncate font-extrabold">{r.tx.payer_name || '—'}</span>
          <span className="block truncate text-xs font-semibold text-[var(--sf-soft)]">{r.tx.payer_email || '—'}</span>
        </span>
      </span>
    ),
  },
  { key: 'type', label: 'Type', width: '14%', render: (r) => <span className="text-[13px] font-semibold">{typeLabel(r.tx.payment_type)}</span> },
  {
    key: 'amount',
    label: 'Amount',
    width: '10%',
    render: (r) => <span className="font-extrabold tabular-nums">{formatUSD(r.tx.amount_cents)}</span>,
  },
  { key: 'email', label: 'Email', width: '10%', render: (r) => <EmailStatusPill status={r.emailStatus} /> },
  {
    key: 'subject',
    label: 'Subject / Error',
    render: (r) => (
      <span
        className={`block truncate text-[13px] font-semibold ${r.emailStatus === 'error' ? 'text-[var(--sf-coral-deep)]' : 'text-[var(--sf-soft)]'}`}
        title={emailDetail(r)}
      >
        {emailDetail(r)}
      </span>
    ),
  },
]

function PipelineCard({ row }: { row: PipelineRow }) {
  return (
    <span className="flex min-w-0 flex-col gap-2">
      <span className="flex min-w-0 items-center gap-3">
        <PersonAvatar id={row.tx.payer_email ?? row.tx.id} name={row.tx.payer_name} size="md" />
        <span className="min-w-0 flex-1">
          <span className="block truncate text-[15px] font-extrabold">{row.tx.payer_name || '—'}</span>
          <span className="block truncate text-sm font-semibold text-[var(--sf-soft)]">{row.tx.payer_email || '—'}</span>
        </span>
        <span className="shrink-0 text-[15px] font-extrabold tabular-nums">{formatUSD(row.tx.amount_cents)}</span>
      </span>
      <span className="flex min-w-0 flex-wrap items-center gap-x-2 gap-y-1 text-xs font-bold text-[var(--sf-soft)]">
        <EmailStatusPill status={row.emailStatus} />
        <span>{typeLabel(row.tx.payment_type)}</span>
        <span aria-hidden="true">·</span>
        <span>{formatDate(row.tx.created_at)}</span>
      </span>
      <span className={`block truncate text-xs font-semibold ${row.emailStatus === 'error' ? 'text-[var(--sf-coral-deep)]' : 'text-[var(--sf-soft)]/80'}`}>
        {emailDetail(row)}
      </span>
    </span>
  )
}

const DEFAULT_RANGE = 30

export function PipelineClient({ transactions, emailLogs }: { transactions: Transaction[]; emailLogs: EmailLog[] }) {
  const [search, setSearch] = useState('')
  const [typeFilter, setTypeFilter] = useState('all')
  const [statusFilter, setStatusFilter] = useState('all')
  const [dateRange, setDateRange] = useState(DEFAULT_RANGE)
  const [selectedRow, setSelectedRow] = useState<PipelineRow | null>(null)

  const rows = useMemo<PipelineRow[]>(() => {
    // Index email logs by application_id
    const byAppId: Record<string, EmailLog[]> = {}
    for (const log of emailLogs) {
      if (log.application_id) {
        byAppId[log.application_id] ??= []
        byAppId[log.application_id].push(log)
      }
    }

    // Index email logs without application_id by to_address
    const noAppLogs = emailLogs.filter(l => !l.application_id)

    return transactions.map(tx => {
      let email: EmailLog | null = null
      const txTime = new Date(tx.created_at).getTime()
      const WINDOW_MS = 24 * 60 * 60 * 1000

      if (tx.application_id && byAppId[tx.application_id]) {
        email = byAppId[tx.application_id]
          .filter(l => Math.abs(new Date(l.sent_at).getTime() - txTime) < WINDOW_MS)
          .sort((a, b) => Math.abs(new Date(a.sent_at).getTime() - txTime) - Math.abs(new Date(b.sent_at).getTime() - txTime))[0] ?? null
      }
      if (!email && tx.payer_email) {
        email = noAppLogs
          .filter(l => l.to_address === tx.payer_email && Math.abs(new Date(l.sent_at).getTime() - txTime) < WINDOW_MS)
          .sort((a, b) => Math.abs(new Date(a.sent_at).getTime() - txTime) - Math.abs(new Date(b.sent_at).getTime() - txTime))[0] ?? null
      }

      const emailStatus: PipelineRow['emailStatus'] =
        email === null ? 'missing' :
        email.status === 'error' ? 'error' : 'sent'

      return { tx, email, emailStatus }
    })
  }, [transactions, emailLogs])

  const filtered = useMemo(() => {
    const cutoff = dateRange === Infinity ? 0 : Date.now() - dateRange * 24 * 60 * 60 * 1000
    const q = search.toLowerCase().trim()
    return rows.filter(row => {
      if (dateRange !== Infinity && new Date(row.tx.created_at).getTime() < cutoff) return false
      if (typeFilter !== 'all' && row.tx.payment_type !== typeFilter) return false
      if (statusFilter !== 'all' && row.emailStatus !== statusFilter) return false
      if (q) {
        const haystack = [row.tx.payer_email, row.tx.payer_name, row.tx.payment_type].join(' ').toLowerCase()
        if (!haystack.includes(q)) return false
      }
      return true
    })
  }, [rows, search, typeFilter, statusFilter, dateRange])

  const stats = useMemo(() => {
    const total = filtered.length
    const sent = filtered.filter(r => r.emailStatus === 'sent').length
    const missing = filtered.filter(r => r.emailStatus === 'missing').length
    const errors = filtered.filter(r => r.emailStatus === 'error').length
    const errorRate = total > 0 ? Math.round(((missing + errors) / total) * 100) : 0
    return { total, sent, missing, errors, errorRate }
  }, [filtered])

  const paymentTypes = useMemo(() => {
    const types = [...new Set(transactions.map(t => t.payment_type))]
    return types.sort()
  }, [transactions])

  const activeCount = (typeFilter !== 'all' ? 1 : 0) + (statusFilter !== 'all' ? 1 : 0) + (dateRange !== DEFAULT_RANGE ? 1 : 0)
  const clearFilters = () => {
    setTypeFilter('all')
    setStatusFilter('all')
    setDateRange(DEFAULT_RANGE)
  }

  return (
    <div className="flex flex-col gap-5">
      <StatTiles
        label="Pipeline totals"
        tiles={[
          { value: 'payments', label: 'Payments', count: stats.total, tint: 'sky' },
          { value: 'sent', label: 'Emails Sent', count: stats.sent, tint: 'mint' },
          { value: 'missing', label: 'Emails Missing', count: stats.missing, tint: 'butter' },
          { value: 'errors', label: 'Errors', count: stats.errors, tint: 'coral' },
          {
            value: 'rate',
            label: 'Missing Rate',
            count: `${stats.errorRate}%`,
            tint: stats.errorRate > 20 ? 'coral' : 'lav',
            hint: 'missing + errors',
          },
        ]}
      />

      <FilterBar
        search={<SearchField value={search} onChange={setSearch} placeholder="Search email or name…" label="Search payments" />}
        activeCount={activeCount}
        resultCount={filtered.length}
        resultNoun={filtered.length === 1 ? 'row' : 'rows'}
        onClear={clearFilters}
      >
        <FilterChips
          label="Date"
          options={DATE_RANGES.map((dr) => ({ value: dr.label, label: dr.label }))}
          isActive={(v) => DATE_RANGES.find((dr) => dr.label === v)?.days === dateRange}
          onToggle={(v) => setDateRange(DATE_RANGES.find((dr) => dr.label === v)?.days ?? DEFAULT_RANGE)}
        />
        <FilterChips
          label="Email"
          options={[
            { value: 'sent', label: 'Sent', tint: 'mint' },
            { value: 'missing', label: 'Missing', tint: 'butter' },
            { value: 'error', label: 'Error', tint: 'coral' },
          ]}
          isActive={(v) => statusFilter === v}
          onToggle={(v) => setStatusFilter((cur) => (cur === v ? 'all' : v))}
          onClear={statusFilter !== 'all' ? () => setStatusFilter('all') : undefined}
          clearLabel="All statuses"
        />
        <FilterChips
          label="Type"
          options={paymentTypes.map((t) => ({ value: t, label: typeLabel(t) }))}
          isActive={(v) => typeFilter === v}
          onToggle={(v) => setTypeFilter((cur) => (cur === v ? 'all' : v))}
          onClear={typeFilter !== 'all' ? () => setTypeFilter('all') : undefined}
          clearLabel="All types"
        />
      </FilterBar>

      <p className="-mt-1 text-sm font-bold text-[var(--sf-soft)]" aria-live="polite">
        {filtered.length} row{filtered.length !== 1 ? 's' : ''}
      </p>

      {filtered.length === 0 ? (
        <EmptyState emoji="💳" title="No transactions found" />
      ) : (
        <DataTable
          caption="Payments and their confirmation emails"
          columns={COLUMNS}
          rows={filtered}
          rowKey={(r) => r.tx.id}
          rowLabel={(r) => `Open ${r.tx.payer_name || r.tx.payer_email || typeLabel(r.tx.payment_type)}`}
          onRowClick={(row) => setSelectedRow(selectedRow?.tx.id === row.tx.id ? null : row)}
          activeKey={selectedRow?.tx.id ?? null}
          renderCard={(r) => <PipelineCard row={r} />}
        />
      )}

      <TransactionSidebar
        row={selectedRow}
        onClose={() => setSelectedRow(null)}
      />
    </div>
  )
}
