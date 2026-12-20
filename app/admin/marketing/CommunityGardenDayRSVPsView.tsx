'use client'

import { useState } from 'react'
import { DataTable, type DataColumn } from '../_garden/table'
import { MarketingEmpty, MarketingStats, RsvpStatusPill, formatDateTime, useLatched } from './marketingParts'
import { CommunityGardenDayRsvpDetailSidebar } from './CommunityGardenDayRsvpDetailSidebar'
import type { CommunityGardenDayRsvp } from './page'

const formatDate = formatDateTime

function parseAttendeeCount(value: string): number {
  const match = value.trim().match(/\d+/)
  return match ? parseInt(match[0], 10) : 0
}

const FAMILY_LABELS: Record<string, string> = {
  yes: 'Yes',
  no: 'No',
  interested: 'Interested',
}

const HEAR_LABELS: Record<string, string> = {
  friend: 'Friend / Word of Mouth',
  instagram: 'Instagram',
  facebook: 'Facebook',
  google: 'Google',
  nextdoor: 'Nextdoor',
  other: 'Other',
}

export function CommunityGardenDayRSVPsView({
  rsvps,
}: {
  rsvps: CommunityGardenDayRsvp[]
}) {
  const [selectedRsvp, setSelectedRsvp] = useState<CommunityGardenDayRsvp | null>(
    null,
  )

  const totalAdults = rsvps.reduce(
    (sum, r) => sum + parseAttendeeCount(r.adults_attending),
    0,
  )
  const totalChildren = rsvps.reduce(
    (sum, r) => sum + parseAttendeeCount(r.children_attending),
    0,
  )
  const totalPeople = totalAdults + totalChildren

  const shown = useLatched(selectedRsvp)

  if (rsvps.length === 0) {
    return <MarketingEmpty>No RSVPs yet.</MarketingEmpty>
  }

  const columns: DataColumn<CommunityGardenDayRsvp>[] = [
    { key: 'submitted', label: 'Submitted', width: '11rem', render: (r) => <span className="whitespace-nowrap text-[var(--sf-soft)]">{formatDate(r.created_at)}</span> },
    { key: 'parent', label: 'Parent', render: (r) => <span className="block max-w-[160px] truncate font-extrabold">{r.parent_name}</span> },
    { key: 'email', label: 'Email', render: (r) => <span className="block max-w-[200px] truncate text-[var(--sf-soft)]">{r.email}</span> },
    { key: 'phone', label: 'Phone', width: '8.5rem', render: (r) => <span className="whitespace-nowrap">{r.phone ?? '—'}</span> },
    { key: 'adults', label: 'Adults', width: '5rem', render: (r) => <span className="block truncate">{r.adults_attending}</span> },
    { key: 'children', label: 'Children', width: '5.5rem', render: (r) => <span className="block truncate">{r.children_attending}</span> },
    { key: 'family', label: 'Sage Field?', width: '7rem', render: (r) => FAMILY_LABELS[r.is_sage_field_family] ?? r.is_sage_field_family },
    {
      key: 'heard',
      label: 'How Heard',
      render: (r) => (
        <span className="block max-w-[150px] truncate text-[var(--sf-soft)]">
          {r.hear_about_us ? (HEAR_LABELS[r.hear_about_us] ?? r.hear_about_us) : '—'}
        </span>
      ),
    },
    { key: 'status', label: 'Status', width: '6.5rem', render: (r) => <RsvpStatusPill status={r.status} /> },
  ]

  return (
    <div className="flex flex-col gap-5">
      <MarketingStats
        label="Community Garden Day totals"
        stats={[
          { label: 'RSVPs', value: rsvps.length },
          { label: 'Adults', value: totalAdults, tint: 'sky' },
          { label: 'Children', value: totalChildren, tint: 'butter' },
          { label: 'Total Attendees', value: totalPeople, tint: 'lav' },
        ]}
      />

      <DataTable
        caption="Community Garden Day RSVPs"
        columns={columns}
        rows={rsvps}
        rowKey={(r) => r.id}
        rowLabel={(r) => `Open RSVP · ${r.parent_name}`}
        onRowClick={setSelectedRsvp}
        activeKey={selectedRsvp?.id ?? null}
        cardsBelow="lg"
        renderCard={(r) => (
          <div className="flex flex-col gap-1.5">
            <div className="flex items-start justify-between gap-2">
              <p className="min-w-0 truncate text-[15px] font-extrabold">{r.parent_name}</p>
              <RsvpStatusPill status={r.status} />
            </div>
            <p className="truncate text-sm text-[var(--sf-soft)]">{r.email}{r.phone ? ` · ${r.phone}` : ''}</p>
            <p className="text-sm font-semibold">
              Adults {r.adults_attending} · Children {r.children_attending}
              <span className="font-normal text-[var(--sf-soft)]"> · Sage Field? {FAMILY_LABELS[r.is_sage_field_family] ?? r.is_sage_field_family}</span>
            </p>
            <p className="text-xs font-semibold text-[var(--sf-soft)]">{formatDate(r.created_at)}</p>
          </div>
        )}
      />

      {shown && (
        <CommunityGardenDayRsvpDetailSidebar
          key={shown.id}
          rsvp={shown}
          isOpen={!!selectedRsvp}
          onClose={() => setSelectedRsvp(null)}
        />
      )}
    </div>
  )
}
