'use client'

import { useState, useEffect } from 'react'
import { getParentTransactions } from '../../actions/getParentTransactions'
import { formatHomeschoolSubline, formatSchoolYearMonthsFromMetadata } from '@/shared/billing/school-year'
import { ChevronDown } from 'lucide-react'
import { StatusPill, TRANSACTION_STATUS_TINT, tintFor } from '../_garden/status'
import { Spinner } from '@/app/parent/_garden/ui'

type Transaction = {
  id: string
  payment_type: string
  status: string
  amount_cents: number
  intended_amount_cents: number | null
  cover_fees: boolean | null
  payer_email: string | null
  description: string | null
  student_id: string | null
  application_id: string | null
  metadata: Record<string, unknown> | null
  created_at: string
}

function formatCents(cents: number): string {
  return new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' }).format(cents / 100)
}

function formatDate(iso: string): string {
  return new Date(iso).toLocaleDateString('en-US', { year: 'numeric', month: 'short', day: 'numeric' })
}

function formatPaymentType(type: string): string {
  return type.split('_').map((w) => w.charAt(0).toUpperCase() + w.slice(1)).join(' ')
}

function StatusBadge({ status }: { status: string }) {
  return (
    <StatusPill tint={tintFor(TRANSACTION_STATUS_TINT, status, 'butter')} size="xs">
      {status.charAt(0).toUpperCase() + status.slice(1)}
    </StatusPill>
  )
}

function getSubLine(tx: Transaction): string | null {
  const meta = (tx.metadata ?? {}) as Record<string, string>
  if (tx.payment_type === 'summer_tuition') return null
  if (meta.selected_months) {
    if (tx.payment_type === 'school_year_tuition') {
      const formatted = formatSchoolYearMonthsFromMetadata(meta.selected_months, 'short')
      if (formatted) return formatted
    }
    const months = meta.selected_months.split(',').filter(Boolean)
    if (months.length > 0) return months.join(', ')
  }
  if (tx.payment_type === 'homeschool_dropin') {
    return formatHomeschoolSubline(meta)
  }
  if (meta.selected_weeks) {
    const wks = meta.selected_weeks.split(',').filter(Boolean)
    if (wks.length > 0) return `${wks.length} week${wks.length !== 1 ? 's' : ''}`
  }
  if (meta.selected_fridays) {
    const fridays = meta.selected_fridays.split(',').filter(Boolean)
    if (fridays.length > 0) return `${fridays.length} Friday${fridays.length !== 1 ? 's' : ''}`
  }
  return null
}

function TransactionDetail({ tx }: { tx: Transaction }) {
  const meta = (tx.metadata ?? {}) as Record<string, string>
  const fee =
    tx.cover_fees && tx.intended_amount_cents != null
      ? tx.amount_cents - tx.intended_amount_cents
      : 0
  const subLine = getSubLine(tx)

  return (
    <div className="mt-3 flex flex-col gap-3 border-t border-[var(--sf-ink)]/[0.08] pt-3 text-xs font-semibold">
      <div>
        <p className="text-sm font-extrabold">{formatPaymentType(tx.payment_type)}</p>
        {tx.description && <p className="mt-0.5 text-[var(--sf-soft)]">{tx.description}</p>}
      </div>

      {tx.student_id && (
        <div>
          <p className="mb-1 font-extrabold text-[var(--sf-soft)]">Student</p>
          <p className="break-all">{tx.student_id}</p>
          {subLine && <p className="mt-0.5 text-[var(--sf-soft)]">{subLine}</p>}
        </div>
      )}

      <dl className="flex flex-col gap-1.5 tabular-nums">
        {tx.intended_amount_cents != null && (
          <div className="flex justify-between gap-3">
            <dt className="text-[var(--sf-soft)]">Subtotal</dt>
            <dd>{formatCents(tx.intended_amount_cents)}</dd>
          </div>
        )}
        {tx.cover_fees && fee > 0 && (
          <div className="flex justify-between gap-3">
            <dt className="text-[var(--sf-soft)]">{meta.payment_method === 'ach' ? 'ACH processing fee' : 'Card processing fee'}</dt>
            <dd>{formatCents(fee)}</dd>
          </div>
        )}
        <div className="mt-1 flex justify-between gap-3 border-t border-[var(--sf-ink)]/[0.08] pt-2 font-extrabold">
          <dt>Total charged</dt>
          <dd>{formatCents(tx.amount_cents)}</dd>
        </div>
      </dl>

      {tx.payer_email && (
        <p className="text-[var(--sf-soft)]">
          Paid by <span className="break-all text-[var(--sf-ink)]">{tx.payer_email}</span>
        </p>
      )}
    </div>
  )
}

interface PaymentHistoryProps {
  parentId: string
}

export function PaymentHistory({ parentId }: PaymentHistoryProps) {
  const [transactions, setTransactions] = useState<Transaction[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [expandedIds, setExpandedIds] = useState<Set<string>>(new Set())

  useEffect(() => {
    getParentTransactions(parentId)
      .then((data) => setTransactions(data as Transaction[]))
      .catch((err) => setError(err instanceof Error ? err.message : 'Failed to load transactions'))
      .finally(() => setLoading(false))
  }, [parentId])

  const toggle = (id: string) => {
    setExpandedIds((prev) => {
      const next = new Set(prev)
      if (next.has(id)) next.delete(id)
      else next.add(id)
      return next
    })
  }

  if (loading) {
    return (
      <div className="flex items-center justify-center gap-2 rounded-[18px] bg-[var(--sf-cream)] p-4 text-sm font-semibold text-[var(--sf-soft)]" role="status">
        <Spinner />
        Loading transactions…
      </div>
    )
  }

  if (error) {
    return (
      <div className="rounded-[18px] bg-[var(--sf-butter)]/60 p-3" role="alert">
        <p className="text-xs font-bold text-[#7a5b00]">Error loading transactions: {error}</p>
      </div>
    )
  }

  if (transactions.length === 0) {
    return (
      <div className="rounded-[18px] bg-[var(--sf-cream)] p-4 text-center">
        <p className="text-sm font-semibold text-[var(--sf-soft)]">No transactions found.</p>
      </div>
    )
  }

  return (
    <ul className="flex flex-col gap-2">
      {transactions.map((tx) => {
        const isExpanded = expandedIds.has(tx.id)
        return (
          <li key={tx.id} className="rounded-[18px] bg-[var(--sf-cream)] ring-1 ring-[var(--sf-ink)]/[0.06]">
            <button
              type="button"
              onClick={() => toggle(tx.id)}
              aria-expanded={isExpanded}
              className="flex w-full items-center justify-between gap-2 rounded-[18px] px-3.5 py-3 text-left transition hover:bg-white focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-[var(--sf-sky)] cursor-pointer"
            >
              <span className="min-w-0 flex-1">
                <span className="flex flex-wrap items-center gap-2">
                  <span className="truncate text-sm font-extrabold">
                    {formatPaymentType(tx.payment_type)}
                  </span>
                  <StatusBadge status={tx.status} />
                </span>
                {tx.description && (
                  <span className="mt-0.5 block truncate text-xs font-semibold text-[var(--sf-soft)]">{tx.description}</span>
                )}
                <span className="mt-0.5 block text-xs font-semibold text-[var(--sf-soft)]/80">{formatDate(tx.created_at)}</span>
              </span>
              <span className="flex shrink-0 items-center gap-1.5">
                <span className="sf-display text-base tabular-nums">{formatCents(tx.amount_cents)}</span>
                <ChevronDown className={`h-4 w-4 text-[var(--sf-soft)] transition-transform ${isExpanded ? 'rotate-180' : ''}`} aria-hidden="true" />
              </span>
            </button>
            {isExpanded && <div className="px-3.5 pb-3"><TransactionDetail tx={tx} /></div>}
          </li>
        )
      })}
    </ul>
  )
}
