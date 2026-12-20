'use client'

import { useState } from 'react'
import { sendInfoSessionReminderEmail } from '../../actions/sendInfoSessionReminderEmail'
import type { InfoSessionRsvp } from './page'
import AdminSheet from '../_garden/AdminSheet'
import { DataTable, type DataColumn } from '../_garden/table'
import { StatusPill } from '../_garden/status'
import { SheetField, SheetFieldGrid, SheetSection, SendButton } from '../_garden/sheetParts'
import { btnGhostSm } from '@/app/parent/_garden/ui'
import { MarketingEmpty, MarketingStats, formatDateTime as formatDate, useEmailSend, useLatched } from './marketingParts'

const PROGRAM_LABELS: Record<string, string> = {
  'summer-2026': 'Summer 2026',
  'school-year': 'School Year 2026–2027',
  'homeschool': 'Homeschool Drop-In',
}

function formatPrograms(programs: string[] | null) {
  if (!programs || programs.length === 0) return '—'
  return programs.map((p) => PROGRAM_LABELS[p] ?? p).join(' · ')
}

function InfoSessionReminderControls({ rsvp }: { rsvp: InfoSessionRsvp }) {
  const reminder = useEmailSend()

  const handleSendReminder = () =>
    reminder.run(
      () => sendInfoSessionReminderEmail({ firstName: rsvp.first_name, email: rsvp.email }),
      'Reminder email',
      `${rsvp.first_name} ${rsvp.last_name}`,
    )

  return (
    <SheetSection title="Outreach">
      <SendButton
        label="Send Reminder Email"
        sending={reminder.sending}
        sent={reminder.sent}
        error={reminder.error}
        onClick={handleSendReminder}
      />
    </SheetSection>
  )
}

const fullName = (r: InfoSessionRsvp) => `${r.first_name} ${r.last_name}`

export function InfoSessionTable({ rsvps }: { rsvps: InfoSessionRsvp[] }) {
  const [showSubmitted, setShowSubmitted] = useState(false)
  const [selectedRsvp, setSelectedRsvp] = useState<InfoSessionRsvp | null>(null)
  const shown = useLatched(selectedRsvp)

  const totalChildren = rsvps.reduce((sum, r) => sum + (r.children?.length ?? 0), 0)

  if (rsvps.length === 0) {
    return <MarketingEmpty>No RSVPs yet.</MarketingEmpty>
  }

  const columns: DataColumn<InfoSessionRsvp>[] = [
    { key: 'name', label: 'Name', render: (r) => <span className="font-extrabold">{fullName(r)}</span> },
    { key: 'email', label: 'Email', render: (r) => <span className="block max-w-[200px] truncate">{r.email}</span> },
    { key: 'phone', label: 'Phone', width: '8.5rem', render: (r) => <span className="whitespace-nowrap">{r.phone ?? '—'}</span> },
    {
      key: 'programs',
      label: 'Programs',
      render: (r) => <span className="block max-w-[240px] truncate text-[var(--sf-soft)]">{formatPrograms(r.programs)}</span>,
    },
    { key: 'children', label: 'Children', width: '5.5rem', render: (r) => <span className="tabular-nums">{r.children?.length ?? 0}</span> },
    {
      key: 'heard',
      label: 'Hear About Us',
      render: (r) => <span className="block max-w-[160px] truncate text-[var(--sf-soft)]">{r.hear_about_us ?? '—'}</span>,
    },
    ...(showSubmitted
      ? [{
          key: 'submitted',
          label: 'Submitted',
          width: '11rem',
          render: (r: InfoSessionRsvp) => <span className="whitespace-nowrap text-[var(--sf-soft)]">{formatDate(r.created_at)}</span>,
        }]
      : []),
  ]

  return (
    <div className="flex flex-col gap-5">
      {/* Summary bar */}
      <MarketingStats
        label="Info Session totals"
        stats={[
          { label: 'RSVPs', value: rsvps.length },
          { label: 'Children', value: totalChildren, tint: 'butter' },
        ]}
      />

      {/* Toolbar */}
      <div className="flex justify-end">
        <button type="button" onClick={() => setShowSubmitted((v) => !v)} aria-pressed={showSubmitted} className={btnGhostSm}>
          {showSubmitted ? 'Hide submitted' : 'Show submitted'}
        </button>
      </div>

      <DataTable
        caption="Info Session RSVPs"
        columns={columns}
        rows={rsvps}
        rowKey={(r) => r.id}
        rowLabel={(r) => `Open RSVP · ${fullName(r)}`}
        onRowClick={setSelectedRsvp}
        activeKey={selectedRsvp?.id ?? null}
        cardsBelow="lg"
        renderCard={(r) => (
          <div className="flex flex-col gap-1.5">
            <p className="truncate text-[15px] font-extrabold">{fullName(r)}</p>
            <p className="truncate text-sm text-[var(--sf-soft)]">{r.email}{r.phone ? ` · ${r.phone}` : ''}</p>
            <p className="text-sm font-semibold">
              {formatPrograms(r.programs)}
              <span className="font-normal text-[var(--sf-soft)]"> · {r.children?.length ?? 0} children</span>
            </p>
            {showSubmitted ? <p className="text-xs font-semibold text-[var(--sf-soft)]">{formatDate(r.created_at)}</p> : null}
          </div>
        )}
      />

      <AdminSheet
        isOpen={!!selectedRsvp}
        onClose={() => setSelectedRsvp(null)}
        title={shown ? fullName(shown) : ''}
        icon="🗓️"
        note="RSVP Details"
      >
        {shown && (
          <>
            {/* Contact info */}
            <SheetSection title="RSVP Details">
              <SheetFieldGrid>
                <SheetField label="Email" value={shown.email} />
                <SheetField label="Phone" value={shown.phone ?? '—'} />
                <SheetField label="How They Heard" value={shown.hear_about_us ?? '—'} />
                <SheetField label="Submitted" value={formatDate(shown.created_at)} />
              </SheetFieldGrid>
            </SheetSection>

            {/* Programs */}
            <SheetSection title="Programs">
              {shown.programs && shown.programs.length > 0 ? (
                <div className="flex flex-wrap gap-1.5">
                  {shown.programs.map((p) => (
                    <StatusPill key={p} tint="mint">{PROGRAM_LABELS[p] ?? p}</StatusPill>
                  ))}
                </div>
              ) : (
                <p className="text-[15px] font-semibold text-[var(--sf-soft)]">—</p>
              )}
            </SheetSection>

            {/* Children */}
            <SheetSection title={`Children (${shown.children?.length ?? 0})`}>
              {shown.children && shown.children.length > 0 ? (
                <ul className="flex flex-col gap-1.5">
                  {shown.children.map((child, idx) => (
                    <li key={idx} className="flex items-center justify-between gap-3 rounded-[14px] bg-[var(--sf-cream)] px-3 py-2 text-sm font-semibold">
                      <span className="min-w-0 truncate">{child.name}</span>
                      <span className="shrink-0 text-[var(--sf-soft)]">Age {child.age}</span>
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="text-[15px] font-semibold text-[var(--sf-soft)]">—</p>
              )}
            </SheetSection>

            <InfoSessionReminderControls key={shown.id} rsvp={shown} />

            {/* Questions */}
            <SheetSection title="Questions">
              <p className={`whitespace-pre-wrap text-[15px] leading-relaxed ${shown.questions ? 'font-semibold' : 'text-[var(--sf-soft)]'}`}>
                {shown.questions ?? '—'}
              </p>
            </SheetSection>
          </>
        )}
      </AdminSheet>
    </div>
  )
}
