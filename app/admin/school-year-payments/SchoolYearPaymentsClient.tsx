'use client'

import { useState, useMemo } from 'react'
import { ExternalLink, ChevronRight, ChevronDown } from 'lucide-react'
import AdminSheet from '../_garden/AdminSheet'
import { AdminPageHeader } from '../_garden/AdminPage'
import { DataTable, type DataColumn } from '../_garden/table'
import { FilterBar, FilterChips, SearchField, StatTiles, ToggleSwitch } from '../_garden/filters'
import { StatusPill, SY_PAYMENT_TYPE_TINT, tintFor } from '../_garden/status'
import { PersonAvatar } from '../_garden/avatar'
import { EmptyState } from '@/app/parent/_garden/states'
import { linkSoft } from '@/app/parent/_garden/ui'
import {
  buildSupplyFeeStudentLines,
  getSupplyFeeCheckoutStudentIds,
  bundleSelectedMonths,
  homeschoolBundleShortLabel,
  supplyFeeBundleKinds,
  type SupplyFeeBreakdownLine,
} from '@/app/lib/supply-fee-breakdown'

type StripeTransaction = {
  id: string
  stripe_session_id: string | null
  stripe_payment_intent_id: string | null
  payment_type: string
  status: string
  amount_cents: number
  intended_amount_cents: number | null
  currency: string
  cover_fees: boolean | null
  payer_name: string | null
  payer_email: string | null
  description: string | null
  student_id: string | null
  application_id: string | null
  parent_id: string | null
  metadata: Record<string, unknown> | null
  created_at: string
  updated_at: string | null
  is_deleted: boolean
  exclude_from_revenue: boolean
}

type TableRow =
  | { kind: 'parent'; tx: StripeTransaction; child: StripeTransaction }
  | { kind: 'child'; tx: StripeTransaction }
  | { kind: 'single'; tx: StripeTransaction }

interface Props {
  transactions: StripeTransaction[]
  studentMap: Record<string, string>
  gradeMap: Record<string, string>
  parentNameMap: Record<string, string>
}

const MONTH_LABELS: Record<string, string> = {
  '1': 'Aug', '2': 'Sep', '3': 'Oct', '4': 'Nov', '5': 'Dec',
  '6': 'Jan', '7': 'Feb', '8': 'Mar', '9': 'Apr', '10': 'May',
}

const DAY_LABELS: Record<string, string> = {
  monday: 'Mon', tuesday: 'Tue', wednesday: 'Wed',
  thursday: 'Thu', friday: 'Fri',
}

function formatDate(iso: string) {
  return new Date(iso).toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
    hour12: true,
    timeZone: 'America/Chicago',
  })
}

function formatCents(cents: number): string {
  return (cents / 100).toLocaleString('en-US', { style: 'currency', currency: 'USD' })
}

function stripeUrl(tx: { stripe_payment_intent_id: string | null; stripe_session_id: string | null }): string | null {
  if (tx.stripe_session_id?.startsWith('check_')) return null
  const isTest = process.env.NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY?.startsWith('pk_test_')
  const base = `https://dashboard.stripe.com${isTest ? '/test' : ''}`
  if (tx.stripe_payment_intent_id) return `${base}/payments/${tx.stripe_payment_intent_id}`
  if (tx.stripe_session_id) return `${base}/checkout/sessions/${tx.stripe_session_id}`
  return null
}

function isManualCheckPayment(tx: { stripe_session_id: string | null }): boolean {
  return tx.stripe_session_id?.startsWith('check_') ?? false
}

function isPaid(status: string): boolean {
  return status === 'completed' || status === 'succeeded' || status === 'paid'
}

function isSiblingSplit(tx: StripeTransaction): boolean {
  return (tx.metadata as Record<string, string> | null)?.is_sibling_split === 'true'
}

function isBundledWithSupplyFee(tx: StripeTransaction): boolean {
  return tx.metadata?.bundled_with_supply_fee === 'true'
}

/**
 * A sibling's share of a charge already counted in full on the primary row of the same type.
 * Rows bundled with a supply fee are not: their amount is taken out of the supply total instead,
 * even when they also carry the sibling flag.
 */
function isSiblingShare(tx: StripeTransaction): boolean {
  return isSiblingSplit(tx) && !isBundledWithSupplyFee(tx)
}

/** The charge without any card/ACH fee the family covered (as on the Budget page). */
function centsBeforeFees(tx: StripeTransaction): number {
  return tx.cover_fees ? (tx.intended_amount_cents ?? tx.amount_cents) : tx.amount_cents
}

function isSchoolYearHomeschool(tx: StripeTransaction): boolean {
  if (tx.payment_type !== 'homeschool_dropin') return false
  const meta = (tx.metadata ?? {}) as Record<string, string>
  return meta.program === 'school_year_26_27'
}

function getTypeLabel(tx: StripeTransaction): string {
  if (tx.payment_type === 'supply_fee') return 'Supply Fee'
  if (tx.payment_type === 'school_year_tuition') return 'SY Tuition'
  return 'HS Drop-In (SY)'
}


/** Type label for the badge (kept from the original `getTypeBadge`, minus its colours). */
function getTypeBadge(tx: StripeTransaction): { label: string } {
  if (tx.payment_type === 'supply_fee') return { label: 'Supply Fee' }
  if (tx.payment_type === 'school_year_tuition') return { label: 'SY Tuition' }
  return { label: 'HS Drop-In (SY)' }
}

function TypePill({ tx }: { tx: StripeTransaction }) {
  return (
    <StatusPill tint={tintFor(SY_PAYMENT_TYPE_TINT, tx.payment_type, 'butter')} size="xs" className="whitespace-nowrap">
      {getTypeBadge(tx).label}
    </StatusPill>
  )
}

function PaidPill({ status }: { status: string }) {
  const paid = isPaid(status)
  return (
    <StatusPill tint={paid ? 'mint' : 'butter'} size="xs" className="whitespace-nowrap">
      {paid ? 'Paid' : 'Pending'}
    </StatusPill>
  )
}

/** Months the supply fee bundle pays for: "Aug", or "Nov, Dec". */
function bundleMonthLabels(meta: Record<string, string>): string {
  return (bundleSelectedMonths(meta) ?? '')
    .split(',')
    .filter(Boolean)
    .map(m => MONTH_LABELS[m] ?? m)
    .join(', ')
}

function getDetails(tx: StripeTransaction): string {
  const meta = (tx.metadata ?? {}) as Record<string, string>

  if (tx.payment_type === 'supply_fee') {
    if (meta.bundle_type && meta.bundle_type !== 'none') {
      return `Bundled with ${bundleMonthLabels(meta)}`
    }
    return 'Base fee'
  }

  if (tx.payment_type === 'school_year_tuition') {
    const months = meta.selected_months
      ?.split(',')
      .map(m => MONTH_LABELS[m.trim()] ?? m.trim())
      .filter(Boolean)
    return months?.length ? `Months: ${months.join(', ')}` : '—'
  }

  if (tx.payment_type === 'homeschool') {
    const months = (meta.selected_months ?? '')
      .split(',').map(m => MONTH_LABELS[m.trim()] ?? m.trim()).filter(Boolean)
    return months.length ? `Months: ${months.join(', ')} · bundled` : 'Bundled plan'
  }

  // homeschool_dropin (school year)
  const tier = meta.tier ? `Tier: ${meta.tier}` : ''
  const days = meta.selected_days
    ?.split(',')
    .map(d => DAY_LABELS[d.trim().toLowerCase()] ?? d.trim())
    .filter(Boolean)
    .join(', ')
  const weeks = meta.selected_weeks
    ?.split(',')
    .filter(Boolean)
    .length
  const parts = [tier, days, weeks ? `${weeks} week${weeks !== 1 ? 's' : ''}` : ''].filter(Boolean)
  return parts.join(' · ') || '—'
}

function getParentBundleDetails(tx: StripeTransaction): string {
  const meta = (tx.metadata ?? {}) as Record<string, string>
  const monthLabel = bundleMonthLabels(meta)
  const product = meta.bundle_type === 'homeschool' ? 'homeschool' : 'tuition'
  return monthLabel ? `Supply Fee + ${monthLabel} ${product}` : 'Supply Fee (bundled)'
}

function MetadataAccordion({ metadata }: { metadata: Record<string, unknown> | null }) {
  const [open, setOpen] = useState(false)
  const entries = metadata ? Object.entries(metadata) : []

  return (
    <div className="overflow-hidden rounded-[20px] ring-1 ring-[var(--sf-ink)]/[0.06]">
      <button
        type="button"
        onClick={() => setOpen(o => !o)}
        aria-expanded={open}
        className="flex min-h-11 w-full items-center justify-between bg-white px-4 text-xs font-extrabold text-[var(--sf-soft)] transition hover:text-[var(--sf-ink)] focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-inset focus-visible:ring-[var(--sf-sky)] cursor-pointer"
      >
        <span>Metadata</span>
        {open ? <ChevronDown className="h-4 w-4" aria-hidden="true" /> : <ChevronRight className="h-4 w-4" aria-hidden="true" />}
      </button>
      {open && (
        <div className="border-t border-[var(--sf-ink)]/[0.06] bg-[var(--sf-cream)]/50 px-4 py-3">
          {entries.length === 0 ? (
            <span className="text-xs text-[var(--sf-soft)]">No metadata</span>
          ) : (
            <dl className="flex flex-col gap-1.5 font-mono text-[11px]">
              {entries.map(([k, v]) => (
                <div key={k} className="flex flex-col gap-0.5 sm:flex-row sm:gap-2">
                  <dt className="shrink-0 text-[var(--sf-soft)] sm:min-w-[140px]">{k}</dt>
                  <dd className="break-all text-[var(--sf-ink)]">
                    {typeof v === 'object' ? JSON.stringify(v) : String(v ?? '—')}
                  </dd>
                </div>
              ))}
            </dl>
          )}
        </div>
      )}
    </div>
  )
}

export function SchoolYearPaymentsClient({ transactions, studentMap, gradeMap, parentNameMap }: Props) {
  const [search, setSearch] = useState('')
  const [typeFilter, setTypeFilter] = useState<'all' | 'supply_fee' | 'school_year_tuition' | 'homeschool_dropin' | 'homeschool'>('all')
  const [statusFilter, setStatusFilter] = useState<'all' | 'paid' | 'pending'>('all')
  const [dateRange, setDateRange] = useState<7 | 30 | 90 | 0>(0)
  const [filterEpoch, setFilterEpoch] = useState(() => Date.now())
  const [selectedTx, setSelectedTx] = useState<StripeTransaction | null>(null)
  const [expandedGroups, setExpandedGroups] = useState<Set<string>>(new Set())
  const [excludeTest, setExcludeTest] = useState(true)

  // Filter to only SY-relevant transactions (exclude summer homeschool)
  const syTransactions = useMemo(() => {
    return transactions.filter(tx => {
      if (tx.payment_type === 'homeschool_dropin') return isSchoolYearHomeschool(tx)
      return true
    })
  }, [transactions])

  const baseTxs = useMemo(() => {
    if (!excludeTest) return syTransactions
    return syTransactions.filter(tx => !tx.exclude_from_revenue)
  }, [syTransactions, excludeTest])

  const filtered = useMemo(() => {
    const cutoff = dateRange > 0 ? filterEpoch - dateRange * 24 * 60 * 60 * 1000 : 0

    return baseTxs.filter(tx => {
      if (cutoff && new Date(tx.created_at).getTime() < cutoff) return false

      if (typeFilter !== 'all' && tx.payment_type !== typeFilter) return false

      if (statusFilter === 'paid' && !isPaid(tx.status)) return false
      if (statusFilter === 'pending' && isPaid(tx.status)) return false

      if (search.trim()) {
        const q = search.toLowerCase()
        const studentName = tx.student_id ? studentMap[tx.student_id]?.toLowerCase() ?? '' : ''
        const payerName = (
          tx.payer_name ??
          (tx.parent_id ? parentNameMap[tx.parent_id] : null) ??
          ''
        ).toLowerCase()
        const payerEmail = (tx.payer_email ?? '').toLowerCase()
        if (!studentName.includes(q) && !payerName.includes(q) && !payerEmail.includes(q)) return false
      }

      return true
    })
  }, [baseTxs, typeFilter, statusFilter, dateRange, search, studentMap, parentNameMap, filterEpoch])

  // Stat cards - from all SY transactions (not filtered), before card/ACH fees
  const stats = useMemo(() => {
    const paidTxs = baseTxs.filter(tx => isPaid(tx.status))

    // Tuition / homeschool sold inside a supply fee checkout, by the checkout it belongs to
    const bundledByCheckout = new Map<string, number>()
    for (const t of paidTxs) {
      const primaryId = t.metadata?.primary_session_id
      if (!isBundledWithSupplyFee(t) || typeof primaryId !== 'string') continue
      bundledByCheckout.set(primaryId, (bundledByCheckout.get(primaryId) ?? 0) + centsBeforeFees(t))
    }

    // Supply: what is left after every child's bundled tuition / homeschool (counted below)
    const supplyTotal = paidTxs
      .filter(t => t.payment_type === 'supply_fee' && !isSiblingShare(t))
      .reduce((s, t) => s + centsBeforeFees(t) - (bundledByCheckout.get(t.stripe_session_id ?? '') ?? 0), 0)

    const tuitionTotal = paidTxs
      .filter(t => t.payment_type === 'school_year_tuition' && !isSiblingShare(t))
      .reduce((s, t) => s + centsBeforeFees(t), 0)

    const hsTotal = paidTxs
      .filter(t => (t.payment_type === 'homeschool_dropin' || t.payment_type === 'homeschool') && !isSiblingShare(t))
      .reduce((s, t) => s + centsBeforeFees(t), 0)

    return { supplyTotal, tuitionTotal, hsTotal, combined: supplyTotal + tuitionTotal + hsTotal }
  }, [baseTxs])

  // Build child map: primary_session_id → child transaction
  const { childMap, childIdSet } = useMemo(() => {
    const childMap = new Map<string, StripeTransaction>()
    const childIdSet = new Set<string>()
    for (const tx of baseTxs) {
      const meta = (tx.metadata ?? {}) as Record<string, string>
      if (meta.bundled_with_supply_fee === 'true' && meta.primary_session_id) {
        childMap.set(meta.primary_session_id, tx)
        childIdSet.add(tx.id)
      }
    }
    return { childMap, childIdSet }
  }, [baseTxs])

  // Exclude per-student attribution splits from the table (not separate Stripe charges)
  const tableSource = useMemo(
    () => filtered.filter(tx => !isSiblingSplit(tx)),
    [filtered],
  )

  const visibleResultCount = useMemo(
    () => tableSource.filter(tx => !childIdSet.has(tx.id)).length,
    [tableSource, childIdSet],
  )

  // Build flat array of table rows, injecting expanded children after their parents
  const tableRows = useMemo((): TableRow[] => {
    const rows: TableRow[] = []
    for (const tx of tableSource) {
      if (childIdSet.has(tx.id)) continue
      if (
        tx.payment_type === 'supply_fee' &&
        tx.stripe_session_id &&
        childMap.has(tx.stripe_session_id)
      ) {
        const child = childMap.get(tx.stripe_session_id)!
        rows.push({ kind: 'parent', tx, child })
        if (expandedGroups.has(tx.id)) {
          rows.push({ kind: 'child', tx: child })
        }
      } else {
        rows.push({ kind: 'single', tx })
      }
    }
    return rows
  }, [tableSource, childMap, childIdSet, expandedGroups])

  function toggleGroup(id: string) {
    setExpandedGroups(prev => {
      const next = new Set(prev)
      if (next.has(id)) next.delete(id)
      else next.add(id)
      return next
    })
  }

  const typeOptions = [
    { value: 'supply_fee', label: 'Supply Fee' },
    { value: 'school_year_tuition', label: 'SY Tuition' },
    { value: 'homeschool_dropin', label: 'HS Drop-In (SY)' },
    { value: 'homeschool', label: 'HS Drop-In (SY Bundle)' },
  ] as const

  const activeFilterCount =
    (typeFilter !== 'all' ? 1 : 0) + (statusFilter !== 'all' ? 1 : 0) + (dateRange !== 0 ? 1 : 0) + (excludeTest ? 0 : 1)

  const clearFilters = () => {
    setSearch('')
    setTypeFilter('all')
    setStatusFilter('all')
    setDateRange(0)
    setFilterEpoch(Date.now())
    setExcludeTest(true)
  }

  const studentNameOf = (tx: StripeTransaction) =>
    tx.student_id ? (studentMap[tx.student_id] ?? tx.student_id.slice(0, 8)) : '—'
  const payerNameOf = (tx: StripeTransaction) =>
    tx.payer_name ?? (tx.parent_id ? parentNameMap[tx.parent_id] : null) ?? '—'
  const detailsOf = (row: TableRow) => (row.kind === 'parent' ? getParentBundleDetails(row.tx) : getDetails(row.tx))

  const expander = (row: TableRow) => {
    if (row.kind !== 'parent') return null
    const expanded = expandedGroups.has(row.tx.id)
    return (
      <button
        type="button"
        data-row-stop
        onClick={(e) => {
          e.stopPropagation()
          toggleGroup(row.tx.id)
        }}
        aria-expanded={expanded}
        aria-label={`${expanded ? 'Hide' : 'Show'} bundled payment · ${payerNameOf(row.tx)}`}
        className="relative z-[1] inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-[var(--sf-soft)] transition hover:bg-[var(--sf-mint)] hover:text-[var(--sf-sage-deep)] focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-[var(--sf-sky)] cursor-pointer"
      >
        {expanded ? <ChevronDown className="h-4 w-4" aria-hidden="true" /> : <ChevronRight className="h-4 w-4" aria-hidden="true" />}
      </button>
    )
  }

  const stripeCell = (tx: StripeTransaction) => {
    const link = stripeUrl(tx)
    return link ? (
      <a
        href={link}
        target="_blank"
        rel="noopener noreferrer"
        data-row-stop
        aria-label={`View in Stripe · ${payerNameOf(tx)} (opens in a new tab)`}
        title="View in Stripe"
        className="relative z-[1] inline-flex h-8 w-8 items-center justify-center rounded-full text-[var(--sf-sage-deep)] transition hover:bg-[var(--sf-mint)] focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-[var(--sf-sky)]"
      >
        <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
      </a>
    ) : (
      <span className="text-[var(--sf-soft)]/70">—</span>
    )
  }

  const activeRow = selectedTx ? tableRows.find((r) => r.tx.id === selectedTx.id) : undefined
  const activeRowKey = activeRow ? `${activeRow.kind}-${activeRow.tx.id}` : null

  const columns: DataColumn<TableRow>[] = [
    {
      key: 'date',
      label: 'Date',
      width: '17%',
      render: (row) => (
        <span className={`flex items-center gap-1 whitespace-nowrap text-[13px] font-semibold text-[var(--sf-soft)] ${row.kind === 'child' ? 'pl-8' : ''}`}>
          {row.kind === 'child' && <span aria-hidden="true">↳</span>}
          {expander(row)}
          {formatDate(row.tx.created_at)}
        </span>
      ),
    },
    {
      key: 'student',
      label: 'Student',
      width: '13%',
      render: (row) => {
        const name = studentNameOf(row.tx)
        return name === '—' ? <span className="text-[var(--sf-soft)]/70">—</span> : <span className="font-bold">{name}</span>
      },
    },
    {
      key: 'payer',
      label: 'Payer',
      render: (row) => (
        <span className="block min-w-0">
          <span className="block truncate font-bold">{payerNameOf(row.tx)}</span>
          {row.tx.payer_email && <span className="block truncate text-xs font-semibold text-[var(--sf-soft)]">{row.tx.payer_email}</span>}
        </span>
      ),
    },
    {
      key: 'type',
      label: 'Type',
      width: '14%',
      render: (row) => (
        <span className="flex flex-wrap items-center gap-1.5">
          <TypePill tx={row.tx} />
          {isManualCheckPayment(row.tx) && <StatusPill tint="peach" size="xs">Check</StatusPill>}
        </span>
      ),
    },
    {
      key: 'details',
      label: 'Details',
      width: '16%',
      render: (row) => (
        <span title={detailsOf(row)} className="block truncate text-[13px] text-[var(--sf-soft)]">
          {detailsOf(row)}
        </span>
      ),
    },
    { key: 'amount', label: 'Amount', width: '9%', render: (row) => <span className="whitespace-nowrap font-extrabold tabular-nums">{formatCents(row.tx.amount_cents)}</span> },
    { key: 'status', label: 'Status', width: '8%', render: (row) => <PaidPill status={row.tx.status} /> },
    { key: 'stripe', label: 'Stripe', width: '6%', render: (row) => stripeCell(row.tx) },
  ]

  return (
    <div className="flex flex-col gap-6">
      <AdminPageHeader title="School Year Payments" subtitle="Supply fees, SY tuition, and SY homeschool drop-in transactions" />

      {/* Stat Cards */}
      <StatTiles
        label="School year totals"
        valueSize="sm"
        tiles={[
          { value: 'supply', label: 'Supply Fees', count: formatCents(stats.supplyTotal), tint: 'sky' },
          { value: 'tuition', label: 'SY Tuition', count: formatCents(stats.tuitionTotal), tint: 'lav' },
          { value: 'hs', label: 'SY Homeschool', count: formatCents(stats.hsTotal), tint: 'butter' },
          { value: 'combined', label: 'Combined Total', count: formatCents(stats.combined), tint: 'mint' },
        ]}
      />

      {/* Filters */}
      <FilterBar
        search={<SearchField value={search} onChange={setSearch} placeholder="Search payer, email, student…" label="Search payments" />}
        activeCount={activeFilterCount}
        resultCount={visibleResultCount}
        resultNoun="result"
        onClear={clearFilters}
      >
        <FilterChips
          label="Type"
          options={typeOptions.map((o) => ({ value: o.value, label: o.label, tint: SY_PAYMENT_TYPE_TINT[o.value] }))}
          isActive={(v) => typeFilter === v}
          onToggle={(v) => setTypeFilter(typeFilter === v ? 'all' : (v as typeof typeFilter))}
          onClear={() => setTypeFilter('all')}
          clearLabel="All Types"
        />
        <FilterChips
          label="Status"
          options={[
            { value: 'paid', label: 'Paid', tint: 'mint' },
            { value: 'pending', label: 'Pending', tint: 'butter' },
          ]}
          isActive={(v) => statusFilter === v}
          onToggle={(v) => setStatusFilter(statusFilter === v ? 'all' : (v as typeof statusFilter))}
          onClear={() => setStatusFilter('all')}
          clearLabel="All Statuses"
        />
        <FilterChips
          label="Date"
          options={([7, 30, 90] as const).map((d) => ({ value: String(d), label: `${d}d` }))}
          isActive={(v) => String(dateRange) === v}
          onToggle={(v) => {
            const d = Number(v) as 7 | 30 | 90
            setDateRange(dateRange === d ? 0 : d)
            setFilterEpoch(Date.now())
          }}
          onClear={() => {
            setDateRange(0)
            setFilterEpoch(Date.now())
          }}
          clearLabel="All"
        />
        <ToggleSwitch checked={excludeTest} onChange={setExcludeTest} label="Exclude test" />
      </FilterBar>

      <p className="sr-only" aria-live="polite">
        {visibleResultCount} result{visibleResultCount !== 1 ? 's' : ''}
      </p>

      {/* Table */}
      {tableRows.length === 0 ? (
        <EmptyState emoji="🎒" title="No transactions found." />
      ) : (
        <DataTable
          caption="School year payments"
          columns={columns}
          rows={tableRows}
          rowKey={(row) => `${row.kind}-${row.tx.id}`}
          rowLabel={(row) => `Open ${getTypeLabel(row.tx)} · ${payerNameOf(row.tx)}`}
          onRowClick={(row) => setSelectedTx(row.tx)}
          activeKey={activeRowKey}
          rowTone={(row) => (row.kind === 'child' ? 'bg-[var(--sf-cream)]' : undefined)}
          cardsBelow="lg"
          renderCard={(row) => (
            <span className={`flex min-w-0 flex-col gap-1.5 ${row.kind === 'child' ? 'pl-4' : ''}`}>
              <span className="flex min-w-0 items-start justify-between gap-3">
                <span className="min-w-0">
                  <span className="block truncate text-[15px] font-extrabold">
                    {row.kind === 'child' && <span aria-hidden="true">↳ </span>}
                    {payerNameOf(row.tx)}
                  </span>
                  <span className="block truncate text-sm font-semibold text-[var(--sf-soft)]">
                    {studentNameOf(row.tx) !== '—' ? studentNameOf(row.tx) : row.tx.payer_email}
                  </span>
                </span>
                <span className="shrink-0 text-[15px] font-extrabold tabular-nums">{formatCents(row.tx.amount_cents)}</span>
              </span>
              <span className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs font-bold text-[var(--sf-soft)]">
                <PaidPill status={row.tx.status} />
                <TypePill tx={row.tx} />
                {isManualCheckPayment(row.tx) && <StatusPill tint="peach" size="xs">Check</StatusPill>}
                <span>{formatDate(row.tx.created_at)}</span>
              </span>
              <span className="flex min-w-0 items-center justify-between gap-2">
                <span className="truncate text-xs font-semibold text-[var(--sf-soft)]">{detailsOf(row)}</span>
                <span className="flex shrink-0 items-center gap-1">
                  {expander(row)}
                  {stripeUrl(row.tx) ? stripeCell(row.tx) : null}
                </span>
              </span>
            </span>
          )}
        />
      )}

      {/* Detail Sidebar */}
      <AdminSheet
        isOpen={!!selectedTx}
        onClose={() => setSelectedTx(null)}
        title={selectedTx ? (selectedTx.payer_name ?? selectedTx.payer_email ?? getTypeLabel(selectedTx)) : ''}
        icon="🎒"
        note={selectedTx ? `${getTypeBadge(selectedTx).label} · ${formatCents(selectedTx.amount_cents)}` : undefined}
      >
        {selectedTx && (
          <SidebarReceipt
            tx={selectedTx}
            studentMap={studentMap}
            gradeMap={gradeMap}
            parentNameMap={parentNameMap}
          />
        )}
      </AdminSheet>
    </div>
  )
}

function formatSupplyLineLabel(
  line: SupplyFeeBreakdownLine,
  meta: Record<string, string>,
): string {
  if (line.label === 'Annual Supply Fee') return 'Supply fee'
  if (line.label.startsWith('Homeschool Drop-In')) {
    return homeschoolBundleShortLabel(meta, MONTH_LABELS, DAY_LABELS)
  }
  if (line.label === 'August 2026 Tuition') {
    const monthLabel =
      MONTH_LABELS[meta.bundle_month_index ?? ''] ?? meta.bundle_month_index
    return monthLabel ? `${monthLabel} tuition` : line.label
  }
  return line.label
}

const boxCls = 'rounded-[20px] bg-white px-4 py-3.5 ring-1 ring-[var(--sf-ink)]/[0.06]'
const boxLabelCls = 'mb-1.5 text-xs font-extrabold text-[var(--sf-soft)]'

function SidebarReceipt({
  tx,
  studentMap,
  gradeMap,
  parentNameMap,
}: {
  tx: StripeTransaction
  studentMap: Record<string, string>
  gradeMap: Record<string, string>
  parentNameMap: Record<string, string>
}) {
  const payerName = tx.payer_name ?? (tx.parent_id ? parentNameMap[tx.parent_id] : null) ?? '—'
  const meta = (tx.metadata ?? {}) as Record<string, string>
  const stripeLink = stripeUrl(tx)
  const bundleKinds = supplyFeeBundleKinds(meta)
  const hasSupplyFeeBundle = bundleKinds.tuition || bundleKinds.homeschool
  const checkoutStudentIds =
    tx.payment_type === 'supply_fee'
      ? getSupplyFeeCheckoutStudentIds(meta, tx.student_id)
      : tx.student_id
        ? [tx.student_id]
        : []

  return (
    <div className="flex flex-col gap-3">
      {/* ① Receipt Header */}
      <div className="flex flex-col items-center gap-2.5 rounded-[24px] bg-[var(--sf-butter)]/45 px-5 pb-4 pt-5 text-center">
        <div className="sf-display text-4xl leading-none tabular-nums">{formatCents(tx.amount_cents)}</div>
        <div className="flex flex-wrap items-center justify-center gap-2">
          <TypePill tx={tx} />
          <PaidPill status={tx.status} />
        </div>
        <div className="text-xs font-semibold text-[var(--sf-soft)]">{formatDate(tx.created_at)}</div>
      </div>

      {/* ② Payer + student */}
      <div className="grid grid-cols-1 gap-3 min-[420px]:grid-cols-2">
        <div className={boxCls}>
          <div className={boxLabelCls}>Payer</div>
          <div className="text-sm font-bold">{payerName}</div>
          {tx.payer_email && <div className="mt-0.5 break-all text-xs font-semibold text-[var(--sf-soft)]">{tx.payer_email}</div>}
        </div>
        <div className={boxCls}>
          <div className={boxLabelCls}>{checkoutStudentIds.length > 1 ? 'Students' : 'Student'}</div>
          {checkoutStudentIds.length > 0 ? (
            <div className="flex flex-col gap-2">
              {checkoutStudentIds.map((id) => (
                <div key={id} className="flex min-w-0 items-center gap-2">
                  <PersonAvatar id={id} name={studentMap[id] ?? id.slice(0, 8)} size="sm" />
                  <div className="min-w-0">
                    <div className="truncate text-sm font-bold">{studentMap[id] ?? id.slice(0, 8)}</div>
                    {gradeMap[id] && <div className="text-xs font-semibold text-[var(--sf-soft)]">{gradeMap[id]}</div>}
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <span className="text-[var(--sf-soft)]/70">—</span>
          )}
        </div>
      </div>

      {/* ③ Payment Details */}
      <div className={boxCls}>
        <div className={boxLabelCls}>Payment Details</div>

        {/* Supply fee */}
        {tx.payment_type === 'supply_fee' && hasSupplyFeeBundle && (
          <div className="flex flex-col gap-3 text-sm">
            {checkoutStudentIds.map((studentId) => {
              const isPrimary = studentId === tx.student_id
              const lines = buildSupplyFeeStudentLines(meta, studentId, isPrimary)
              return (
                <div key={studentId}>
                  <div className="mb-1.5 text-xs font-extrabold text-[var(--sf-ink)]">
                    {studentMap[studentId] ?? studentId.slice(0, 8)}
                  </div>
                  <dl className="flex flex-col gap-1.5">
                    {lines.map((line) => (
                      <div key={`${studentId}-${line.label}`} className="flex justify-between gap-3">
                        <dt className="text-[var(--sf-soft)]">{formatSupplyLineLabel(line, meta)}</dt>
                        <dd className="font-bold tabular-nums">{formatCents(line.amountCents)}</dd>
                      </div>
                    ))}
                  </dl>
                </div>
              )
            })}
            {tx.cover_fees &&
              tx.intended_amount_cents != null &&
              tx.amount_cents > tx.intended_amount_cents && (
                <div className="flex justify-between">
                  <span className="text-[var(--sf-soft)]">Card fee</span>
                  <span className="font-bold tabular-nums">{formatCents(tx.amount_cents - tx.intended_amount_cents)}</span>
                </div>
              )}
            <div className="flex justify-between border-t border-[var(--sf-ink)]/10 pt-2 font-extrabold">
              <span>Total</span>
              <span className="tabular-nums">{formatCents(tx.amount_cents)}</span>
            </div>
          </div>
        )}
        {tx.payment_type === 'supply_fee' && !hasSupplyFeeBundle && (
          <div className="text-sm text-[var(--sf-soft)]">Base fee</div>
        )}

        {/* SY Tuition — month pills */}
        {tx.payment_type === 'school_year_tuition' && (() => {
          const months = meta.selected_months
            ?.split(',')
            .map(m => m.trim())
            .filter(Boolean) ?? []
          return months.length > 0 ? (
            <div className="flex flex-wrap gap-1.5">
              {months.map(m => (
                <StatusPill key={m} tint="lav" size="xs">{MONTH_LABELS[m] ?? m}</StatusPill>
              ))}
            </div>
          ) : (
            <span className="text-sm text-[var(--sf-soft)]">No months selected</span>
          )
        })()}

        {/* Homeschool school year bundle row */}
        {tx.payment_type === 'homeschool' && (() => {
          const months = (meta.selected_months ?? '')
            .split(',').map(m => MONTH_LABELS[m.trim()] ?? m.trim()).filter(Boolean)
          return (
            <div className="flex flex-col gap-2">
              <div className="text-sm font-bold">Homeschool Drop-In Plan</div>
              {months.length > 0 && (
                <div className="flex flex-wrap gap-1.5">
                  {months.map(m => (
                    <StatusPill key={m} tint="butter" size="xs">{m}</StatusPill>
                  ))}
                </div>
              )}
              <div className="text-xs font-semibold text-[var(--sf-soft)]">Bundled with supply fee</div>
              <div className="text-sm font-extrabold tabular-nums">{formatCents(tx.amount_cents)}</div>
            </div>
          )
        })()}

        {/* Homeschool drop-in — tier + day chips */}
        {tx.payment_type === 'homeschool_dropin' && (() => {
          const tier = meta.tier
          const days = meta.selected_days?.split(',').map(d => d.trim().toLowerCase()).filter(Boolean) ?? []
          const weekCount = meta.selected_weeks?.split(',').filter(Boolean).length ?? 0
          return (
            <div className="flex flex-col gap-2">
              {tier && (
                <div className="text-sm">
                  <span className="text-[var(--sf-soft)]">Tier </span>
                  <span className="font-bold">{tier}</span>
                </div>
              )}
              {days.length > 0 && (
                <div className="flex flex-wrap gap-1.5">
                  {days.map(d => (
                    <StatusPill key={d} tint="butter" size="xs">{DAY_LABELS[d] ?? d}</StatusPill>
                  ))}
                </div>
              )}
              {weekCount > 0 && (
                <div className="text-sm text-[var(--sf-soft)]">
                  {weekCount} week{weekCount !== 1 ? 's' : ''}
                </div>
              )}
            </div>
          )
        })()}
      </div>

      {/* ④ Stripe section */}
      {stripeLink && (
        <div className={`${boxCls} flex items-center justify-between gap-3`}>
          <div className="min-w-0 truncate font-mono text-[11px] text-[var(--sf-soft)]">
            {tx.stripe_payment_intent_id ?? tx.stripe_session_id ?? ''}
          </div>
          <a href={stripeLink} target="_blank" rel="noopener noreferrer" className={`${linkSoft} shrink-0`}>
            View in Stripe <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
            <span className="sr-only">(opens in a new tab)</span>
          </a>
        </div>
      )}

      {/* ⑤ Metadata accordion */}
      <MetadataAccordion metadata={tx.metadata} />
    </div>
  )
}
