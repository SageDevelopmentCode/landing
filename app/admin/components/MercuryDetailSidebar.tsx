'use client'

import { ExternalLink } from 'lucide-react'
import AdminSheet from '../_garden/AdminSheet'
import { SheetField, SheetSection } from '../_garden/sheetParts'
import { StatusPill } from '../_garden/status'
import { linkSoft } from '@/app/parent/_garden/ui'

export type MercuryTransaction = {
  id: string
  accountId: string
  amount: number
  status: string
  kind: string
  bankDescription: string | null
  merchantName: string | null
  counterpartyName: string | null
  counterpartyNickname: string | null
  note: string | null
  postedAt: string | null
  createdAt: string | null
  estimatedDeliveryDate: string | null
  dashboardLink: string | null
  details: Record<string, unknown> | null
  accountName: string
  accountNumber: string | null
}

interface MercuryDetailSidebarProps {
  transaction: MercuryTransaction | null
  onClose: () => void
}

function formatDate(dateStr: string | null | undefined): string | null {
  if (!dateStr) return null
  const d = new Date(dateStr)
  if (isNaN(d.getTime())) return dateStr
  return d.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })
}

export function MercuryDetailSidebar({ transaction, onClose }: MercuryDetailSidebarProps) {
  if (!transaction) return null

  const isCredit = transaction.amount > 0
  const amountDisplay = `${isCredit ? '+' : ''}${new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency: 'USD',
  }).format(transaction.amount)}`

  const last4 = transaction.accountNumber
    ? transaction.accountNumber.slice(-4)
    : null

  const extraDetails = transaction.details
    ? Object.entries(transaction.details)
        .filter(([, v]) => v != null && v !== '')
        .map(([k, v]) => ({ key: k, value: String(v) }))
    : []

  return (
    <AdminSheet
      isOpen={!!transaction}
      onClose={onClose}
      title="Mercury Transaction"
      icon="🏦"
      note={`${amountDisplay} · ${transaction.accountName}`}
    >
      <SheetSection title="Transaction">
        <div className="flex flex-col gap-0.5">
          <span className="text-xs font-bold text-[var(--sf-soft)]">Amount</span>
          <span
            className={`sf-display text-2xl tabular-nums ${isCredit ? 'text-[var(--sf-sage-deep)]' : 'text-[var(--sf-coral-deep)]'}`}
          >
            {amountDisplay}
          </span>
        </div>
        <div className="flex flex-col gap-0.5">
          <span className="text-xs font-bold text-[var(--sf-soft)]">Status</span>
          <span>
            <MercuryStatusPill status={transaction.status} />
          </span>
        </div>
        <SheetField label="Type" value={transaction.kind ? transaction.kind.charAt(0).toUpperCase() + transaction.kind.slice(1) : null} />
        <SheetField label="Posted Date" value={formatDate(transaction.postedAt)} />
        <SheetField label="Estimated Delivery" value={formatDate(transaction.estimatedDeliveryDate)} />
      </SheetSection>

      <SheetSection title="Description">
        <SheetField label="Bank Description" value={transaction.bankDescription} />
        <SheetField label="Merchant" value={transaction.merchantName} />
        <SheetField label="Note" value={transaction.note} />
      </SheetSection>

      <SheetSection title="Counterparty">
        <SheetField label="Name" value={transaction.counterpartyName} />
        <SheetField label="Nickname" value={transaction.counterpartyNickname} />
      </SheetSection>

      <SheetSection title="Account">
        <SheetField label="Account" value={transaction.accountName} />
        <SheetField label="Last 4" value={last4} />
      </SheetSection>

      {extraDetails.length > 0 && (
        <SheetSection title="Details">
          {extraDetails.map(({ key, value }) => (
            <SheetField key={key} label={key} value={value} />
          ))}
        </SheetSection>
      )}

      {transaction.dashboardLink && (
        <SheetSection title="Links">
          <a
            href={transaction.dashboardLink}
            target="_blank"
            rel="noopener noreferrer"
            className={`${linkSoft} -ml-2 self-start`}
          >
            <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
            View in Mercury
            <span className="sr-only">(opens in a new tab)</span>
          </a>
        </SheetSection>
      )}
    </AdminSheet>
  )
}

/** Mercury status as a Garden pill: sent / posted mint, pending butter, anything else sky. */
export function MercuryStatusPill({ status }: { status: string }) {
  const tint = status === 'sent' || status === 'posted' ? 'mint' : status === 'pending' ? 'butter' : 'sky'
  return (
    <StatusPill tint={tint} size="xs" className="whitespace-nowrap">
      {status}
    </StatusPill>
  )
}
