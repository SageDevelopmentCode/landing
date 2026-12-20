'use client'

import { useState } from 'react'
import { DataTable, type DataColumn } from '../_garden/table'
import { StatusPill } from '../_garden/status'
import { MarketingEmpty, MarketingStats, useLatched } from './marketingParts'
import { FieldFridaySignupDetailSidebar } from './FieldFridaySignupDetailSidebar'
import type { SchoolYearFieldFridaySignup } from '@/app/lib/admin-school-year-field-friday-signups'

function formatDate(iso: string) {
  return new Date(iso).toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  })
}

function formatFridaySummary(dates: string[]): string {
  if (dates.length === 0) return '—'
  if (dates.length <= 2) {
    return dates
      .map((d) => {
        const [y, m, day] = d.split('-').map(Number)
        return new Date(y, m - 1, day).toLocaleDateString('en-US', {
          month: 'short',
          day: 'numeric',
        })
      })
      .join(', ')
  }
  return `${dates.length} Fridays`
}

const SOURCE_LABELS: Record<SchoolYearFieldFridaySignup['signupSource'], string> = {
  parent_portal: 'Parent portal',
  friday_page: '/friday',
  both: 'Both',
}

function PaymentBadge({ status }: { status: 'paid' | 'pending' }) {
  const paid = status === 'paid'
  return <StatusPill tint={paid ? 'mint' : 'butter'} size="xs">{paid ? 'Paid' : 'Pending'}</StatusPill>
}

export function FieldFridaySignupsView({
  signups,
}: {
  signups: SchoolYearFieldFridaySignup[]
}) {
  const [selected, setSelected] = useState<SchoolYearFieldFridaySignup | null>(
    null,
  )

  const uniqueParentEmails = new Set(
    signups.map((s) => s.parentEmail?.toLowerCase()).filter(Boolean),
  ).size
  const totalPaidFridays = signups.reduce(
    (sum, s) => sum + s.paidFridays.length,
    0,
  )

  const shown = useLatched(selected)

  if (signups.length === 0) {
    return <MarketingEmpty>No Field Friday signups yet (parent portal or /friday page).</MarketingEmpty>
  }

  const columns: DataColumn<SchoolYearFieldFridaySignup>[] = [
    { key: 'activity', label: 'Last Activity', width: '8rem', render: (s) => <span className="whitespace-nowrap text-[var(--sf-soft)]">{formatDate(s.lastPaymentAt)}</span> },
    { key: 'parent', label: 'Parent', render: (s) => <span className="block max-w-[180px] truncate font-extrabold">{s.parentName ?? '—'}</span> },
    { key: 'email', label: 'Email', render: (s) => <span className="block max-w-[200px] truncate text-[var(--sf-soft)]">{s.parentEmail}</span> },
    { key: 'child', label: 'Child', render: (s) => <span className="block max-w-[160px] truncate">{s.childName}</span> },
    { key: 'source', label: 'Source', width: '8rem', render: (s) => SOURCE_LABELS[s.signupSource] },
    { key: 'payment', label: 'Payment', width: '6.5rem', render: (s) => <PaymentBadge status={s.paymentStatus} /> },
    { key: 'fridays', label: 'Paid Fridays', width: '8rem', render: (s) => formatFridaySummary(s.paidFridays) },
  ]

  return (
    <div className="flex flex-col gap-5">
      <MarketingStats
        label="Field Friday totals"
        stats={[
          { label: 'Students', value: signups.length },
          { label: 'Families', value: uniqueParentEmails, tint: 'sky' },
          { label: 'Paid Friday Days', value: totalPaidFridays, tint: 'butter' },
        ]}
      />

      <DataTable
        caption="Field Friday signups"
        columns={columns}
        rows={signups}
        rowKey={(s) => s.studentId}
        rowLabel={(s) => `Open signup · ${s.childName}`}
        onRowClick={setSelected}
        activeKey={selected?.studentId ?? null}
        cardsBelow="lg"
        renderCard={(s) => (
          <div className="flex flex-col gap-1.5">
            <div className="flex items-start justify-between gap-2">
              <p className="min-w-0 truncate text-[15px] font-extrabold">{s.childName}</p>
              <PaymentBadge status={s.paymentStatus} />
            </div>
            <p className="truncate text-sm font-semibold">{s.parentName ?? '—'}<span className="font-normal text-[var(--sf-soft)]"> · {s.parentEmail}</span></p>
            <p className="text-sm text-[var(--sf-soft)]">
              {SOURCE_LABELS[s.signupSource]} · {formatFridaySummary(s.paidFridays)} · {formatDate(s.lastPaymentAt)}
            </p>
          </div>
        )}
      />

      {shown && (
        <FieldFridaySignupDetailSidebar
          key={shown.studentId}
          signup={shown}
          isOpen={!!selected}
          onClose={() => setSelected(null)}
        />
      )}
    </div>
  )
}
