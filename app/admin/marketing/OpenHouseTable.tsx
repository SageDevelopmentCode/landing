'use client'

import { useState } from 'react'
import type { OpenHouseRsvp } from './page'
import { AddRsvpSidebar } from './AddRsvpSidebar'
import { EmailThread } from '../components/EmailThread'
import { sendOpenHouseReminderEmail } from '../../actions/sendOpenHouseReminderEmail'
import { sendInfoSessionInviteEmail } from '../../actions/sendInfoSessionInviteEmail'
import { sendParkingEmail } from '../../actions/sendParkingEmail'
import { sendOpenHouseTwoDayReminderEmail } from '../../actions/sendOpenHouseTwoDayReminderEmail'
import AdminSheet from '../_garden/AdminSheet'
import { DataTable, type DataColumn } from '../_garden/table'
import { StatusPill } from '../_garden/status'
import { SheetField, SheetFieldGrid, SheetSection, SendButton } from '../_garden/sheetParts'
import { btnGhostSm, btnInkSm } from '@/app/parent/_garden/ui'
import { MarketingEmpty, MarketingStats, formatDateTime as formatDate, useEmailSend, useLatched } from './marketingParts'

function EnrollmentPill({ status }: { status: string }) {
  const isEnrolled = status === 'enrolled'
  return (
    <StatusPill tint={isEnrolled ? 'mint' : 'sky'} size="xs">
      {isEnrolled ? 'Enrolled' : 'Enrolling'}
    </StatusPill>
  )
}

export function OpenHouseTable({ rsvps, enrolledEmailsArr }: { rsvps: OpenHouseRsvp[], enrolledEmailsArr: { email: string; status: string }[] }) {
  const [localRsvps, setLocalRsvps] = useState(rsvps)
  const [showSubmitted, setShowSubmitted] = useState(false)
  const [selectedRsvp, setSelectedRsvp] = useState<OpenHouseRsvp | null>(null)
  const [showAddSidebar, setShowAddSidebar] = useState(false)
  const reminder = useEmailSend()
  const reminder2 = useEmailSend()
  const infoEmail = useEmailSend()
  const parkingEmail = useEmailSend()
  const shown = useLatched(selectedRsvp)
  const enrollmentMap = new Map(enrolledEmailsArr.map(({ email, status }) => [email, status]))
  const getEnrollmentStatus = (email: string) => enrollmentMap.get(email.toLowerCase()) ?? null
  const totalAdults = localRsvps.reduce((sum, r) => sum + (r.adults_attending ?? 0), 0)
  const totalChildren = localRsvps.reduce((sum, r) => sum + (r.children_attending ?? 0), 0)
  const totalAttendees = totalAdults + totalChildren

  const addSheet = (
    <AddRsvpSidebar
      isOpen={showAddSidebar}
      onClose={() => setShowAddSidebar(false)}
      onRsvpAdded={(rsvp) => setLocalRsvps(prev => [rsvp, ...prev])}
    />
  )

  if (localRsvps.length === 0) {
    return (
      <>
        <MarketingEmpty
          action={
            <button type="button" onClick={() => setShowAddSidebar(true)} className={btnInkSm}>
              Add RSVP
            </button>
          }
        >
          No RSVPs yet.
        </MarketingEmpty>
        {addSheet}
      </>
    )
  }

  const openRsvp = (rsvp: OpenHouseRsvp) => {
    setSelectedRsvp(rsvp)
    reminder.reset()
    reminder2.reset()
    infoEmail.reset()
    parkingEmail.reset()
  }

  const columns: DataColumn<OpenHouseRsvp>[] = [
    { key: 'name', label: 'Name', render: (r) => <span className="font-extrabold">{r.name}</span> },
    {
      key: 'status',
      label: 'Status',
      width: '7.5rem',
      render: (r) => {
        const s = getEnrollmentStatus(r.email)
        return s ? <EnrollmentPill status={s} /> : null
      },
    },
    { key: 'email', label: 'Email', render: (r) => <span className="block max-w-[200px] truncate">{r.email}</span> },
    { key: 'phone', label: 'Phone', width: '9rem', render: (r) => <span className="whitespace-nowrap">{r.phone ?? '—'}</span> },
    { key: 'adults', label: 'Adults', width: '5rem', render: (r) => <span className="tabular-nums">{r.adults_attending}</span> },
    { key: 'children', label: 'Children', width: '5.5rem', render: (r) => <span className="tabular-nums">{r.children_attending}</span> },
    {
      key: 'notes',
      label: 'Notes',
      render: (r) =>
        r.notes ? (
          <span className="block max-w-[220px] truncate text-[var(--sf-soft)]">{r.notes}</span>
        ) : (
          <span className="text-[var(--sf-soft)]">—</span>
        ),
    },
    ...(showSubmitted
      ? [{
          key: 'submitted',
          label: 'Submitted',
          width: '11rem',
          render: (r: OpenHouseRsvp) => <span className="whitespace-nowrap text-[var(--sf-soft)]">{formatDate(r.created_at)}</span>,
        }]
      : []),
  ]

  const shownStatus = shown ? getEnrollmentStatus(shown.email) : null

  return (
    <div className="flex flex-col gap-5">
      {/* Summary bar */}
      <MarketingStats
        label="Open House totals"
        stats={[
          { label: 'RSVPs', value: localRsvps.length },
          { label: 'Adults', value: totalAdults, tint: 'sky' },
          { label: 'Children', value: totalChildren, tint: 'butter' },
          { label: 'Total Attendees', value: totalAttendees, tint: 'lav' },
        ]}
      />

      {/* Toolbar */}
      <div className="flex flex-wrap justify-end gap-2">
        <button type="button" onClick={() => setShowSubmitted((v) => !v)} aria-pressed={showSubmitted} className={btnGhostSm}>
          {showSubmitted ? 'Hide submitted' : 'Show submitted'}
        </button>
        <button type="button" onClick={() => setShowAddSidebar(true)} className={btnInkSm}>
          Add RSVP
        </button>
      </div>

      <DataTable
        caption="Open House RSVPs"
        columns={columns}
        rows={localRsvps}
        rowKey={(r) => r.id}
        rowLabel={(r) => `Open RSVP · ${r.name}`}
        onRowClick={openRsvp}
        activeKey={selectedRsvp?.id ?? null}
        cardsBelow="lg"
        renderCard={(r) => {
          const s = getEnrollmentStatus(r.email)
          return (
            <div className="flex flex-col gap-1.5">
              <div className="flex items-start justify-between gap-2">
                <p className="min-w-0 truncate text-[15px] font-extrabold">{r.name}</p>
                {s ? <EnrollmentPill status={s} /> : null}
              </div>
              <p className="truncate text-sm text-[var(--sf-soft)]">{r.email}</p>
              <p className="text-sm font-semibold">
                {r.adults_attending} adult{r.adults_attending === 1 ? '' : 's'} · {r.children_attending} child{r.children_attending === 1 ? '' : 'ren'}
                {r.phone ? <span className="font-normal text-[var(--sf-soft)]"> · {r.phone}</span> : null}
              </p>
              {r.notes ? <p className="line-clamp-2 text-sm text-[var(--sf-soft)]">{r.notes}</p> : null}
              {showSubmitted ? <p className="text-xs font-semibold text-[var(--sf-soft)]">{formatDate(r.created_at)}</p> : null}
            </div>
          )
        }}
      />

      {addSheet}

      <AdminSheet
        isOpen={!!selectedRsvp}
        onClose={() => setSelectedRsvp(null)}
        title={shown?.name ?? ''}
        icon="🏡"
        note="RSVP Details"
      >
        {shown && (
          <>
            {shownStatus && (
              <div className="mb-4 flex items-center gap-2.5 rounded-[20px] bg-white px-4 py-3 ring-1 ring-[var(--sf-ink)]/[0.06]">
                <EnrollmentPill status={shownStatus} />
                <span className="text-sm font-semibold text-[var(--sf-soft)]">Active application found</span>
              </div>
            )}

            <SheetSection title="RSVP Details">
              <SheetFieldGrid>
                <SheetField label="Email" value={shown.email} />
                <SheetField label="Phone" value={shown.phone ?? '—'} />
                <SheetField label="Adults" value={shown.adults_attending} />
                <SheetField label="Children" value={shown.children_attending} />
              </SheetFieldGrid>
              <SheetField label="Notes" value={shown.notes ?? '—'} />
              <SheetField label="Submitted" value={formatDate(shown.created_at)} />
            </SheetSection>

            <SheetSection title="Outreach">
              <div className="flex flex-col gap-2">
                <SendButton
                  label="Send Reminder 1"
                  sending={reminder.sending}
                  sent={reminder.sent}
                  error={reminder.error}
                  onClick={() => reminder.run(() => sendOpenHouseReminderEmail({ name: shown.name, email: shown.email }), 'Reminder 1', shown.name)}
                />
                <SendButton
                  label="Send Reminder 2"
                  sending={reminder2.sending}
                  sent={reminder2.sent}
                  error={reminder2.error}
                  onClick={() => reminder2.run(() => sendOpenHouseTwoDayReminderEmail({ name: shown.name, email: shown.email }), 'Reminder 2', shown.name)}
                />
                <SendButton
                  label="Send Info Session Invite"
                  sending={infoEmail.sending}
                  sent={infoEmail.sent}
                  error={infoEmail.error}
                  onClick={() => infoEmail.run(() => sendInfoSessionInviteEmail({ name: shown.name, email: shown.email }), 'Info Session invite', shown.name)}
                />
                <SendButton
                  label="Send Parking Email"
                  sending={parkingEmail.sending}
                  sent={parkingEmail.sent}
                  error={parkingEmail.error}
                  onClick={() => parkingEmail.run(() => sendParkingEmail({ name: shown.name, email: shown.email }), 'Parking email', shown.name)}
                />
              </div>
            </SheetSection>

            <SheetSection title="Email History">
              <EmailThread emailAddress={shown.email} />
            </SheetSection>
          </>
        )}
      </AdminSheet>
    </div>
  )
}
