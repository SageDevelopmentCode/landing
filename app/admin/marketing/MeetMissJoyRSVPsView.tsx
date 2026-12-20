'use client'

import { DataTable, type DataColumn } from '../_garden/table'
import { MarketingEmpty, RsvpStatusPill, formatDateTime as formatDate } from './marketingParts'
import type { MeetMissJoyRsvp } from './page'

const columns: DataColumn<MeetMissJoyRsvp>[] = [
  { key: 'submitted', label: 'Submitted', width: '11rem', render: (r) => <span className="whitespace-nowrap text-[var(--sf-soft)]">{formatDate(r.created_at)}</span> },
  { key: 'parent', label: 'Parent Name', render: (r) => <span className="block max-w-[160px] truncate font-extrabold">{r.parent_name}</span> },
  { key: 'email', label: 'Email', render: (r) => <span className="block max-w-[200px] truncate text-[var(--sf-soft)]">{r.email}</span> },
  { key: 'phone', label: 'Phone', width: '8.5rem', render: (r) => <span className="whitespace-nowrap">{r.phone ?? '—'}</span> },
  { key: 'child', label: 'Child', render: (r) => <span className="block max-w-[140px] truncate">{r.child_name}</span> },
  { key: 'age', label: 'Age', width: '4rem', render: (r) => <span className="tabular-nums">{r.child_age}</span> },
  { key: 'adults', label: 'Adults', width: '5rem', render: (r) => r.adults_attending },
  { key: 'status', label: 'Status', width: '6.5rem', render: (r) => <RsvpStatusPill status={r.status} /> },
]

export function MeetMissJoyRSVPsView({ rsvps }: { rsvps: MeetMissJoyRsvp[] }) {
  if (rsvps.length === 0) {
    return <MarketingEmpty>No RSVPs yet.</MarketingEmpty>
  }

  return (
    <DataTable
      caption="Meet Miss Joy RSVPs"
      columns={columns}
      rows={rsvps}
      rowKey={(r) => r.id}
      rowLabel={(r) => r.parent_name}
      cardsBelow="lg"
      renderCard={(r) => (
        <div className="flex flex-col gap-1.5">
          <div className="flex items-start justify-between gap-2">
            <p className="min-w-0 truncate text-[15px] font-extrabold">{r.parent_name}</p>
            <RsvpStatusPill status={r.status} />
          </div>
          <p className="truncate text-sm text-[var(--sf-soft)]">{r.email}{r.phone ? ` · ${r.phone}` : ''}</p>
          <p className="text-sm font-semibold">
            {r.child_name} · Age {r.child_age} · Adults {r.adults_attending}
          </p>
          <p className="text-xs font-semibold text-[var(--sf-soft)]">{formatDate(r.created_at)}</p>
        </div>
      )}
    />
  )
}
