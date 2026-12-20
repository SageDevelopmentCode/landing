'use client'

import { useState } from 'react'
import AdminSheet from '../_garden/AdminSheet'
import { DataTable, type DataColumn } from '../_garden/table'
import { StatusPill, type Tint } from '../_garden/status'
import { SheetField, SheetFieldGrid, SheetSection, SendButton } from '../_garden/sheetParts'
import { useNotify } from '../_garden/feedback'
import { MarketingEmpty, MarketingHeader, MarketingStats, useEmailSend, useLatched } from './marketingParts'
import type { ShadowDayBooking } from './page'
import { sendShadowDayThankYouEmail } from '@/app/actions/sendShadowDayThankYouEmail'
import { sendSchoolYearWeekElevenNewsletterEmail } from '@/app/actions/sendSchoolYearWeekElevenNewsletterEmail'
import { EmailThread } from '../components/EmailThread'

const PAYMENT_STYLES: Record<ShadowDayBooking['payment_status'], { tint: Tint; label: string }> = {
  pending: { tint: 'butter', label: 'Pending' },
  paid:    { tint: 'mint', label: 'Paid' },
}

function PaymentPill({ status }: { status: ShadowDayBooking['payment_status'] }) {
  const p = PAYMENT_STYLES[status]
  return <StatusPill tint={p.tint} size="xs">{p.label}</StatusPill>
}

const REFERRAL_LABELS: Record<string, string> = {
  google: 'Google',
  social_media: 'Social Media',
  friend_family: 'Friend / Family',
  flyer: 'Flyer / Poster',
  other: 'Other',
}

function formatShadowDate(dateStr: string): string {
  const [y, m, d] = dateStr.split('-').map(Number)
  return new Date(y, m - 1, d).toLocaleDateString('en-US', {
    weekday: 'short',
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  })
}

function formatCreatedAt(iso: string): string {
  return new Date(iso).toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
  })
}

function formatEmergencyContact(
  name: string | null | undefined,
  phone: string | null | undefined,
): string {
  if (!name && !phone) return '—'
  if (name && phone) return `${name} · ${phone}`
  return name ?? phone ?? '—'
}

function bookingDetailFields(selected: ShadowDayBooking): { label: string; value: string }[] {
  return [
    { label: 'Shadow Date', value: formatShadowDate(selected.shadow_date) },
    { label: 'Email', value: selected.email },
    { label: 'Phone', value: selected.phone ?? '—' },
    { label: 'Child Name', value: selected.child_name },
    { label: 'Child Grade', value: selected.child_grade ?? '—' },
    {
      label: 'Child Age',
      value: selected.child_age != null ? String(selected.child_age) : '—',
    },
    {
      label: 'Emergency Contact',
      value: formatEmergencyContact(selected.emergency_name, selected.emergency_phone),
    },
    {
      label: 'Outdoor Activity Consent',
      value: selected.consent_outdoor ? '✅ Given' : '❌ Not given',
    },
    {
      label: 'Photo / Social Media Consent',
      value: selected.consent_photo ? '✅ Authorized' : '❌ Not authorized',
    },
    {
      label: 'Interested in Enrollment',
      value: selected.interested_in_enrollment ? '✅ Yes' : 'No',
    },
    { label: 'Signature', value: selected.signature_name ?? '—' },
    {
      label: 'Referral Source',
      value: selected.referral_source
        ? (REFERRAL_LABELS[selected.referral_source] ?? selected.referral_source)
        : '—',
    },
    { label: 'Notes', value: selected.notes ?? '—' },
    { label: 'Booked At', value: formatCreatedAt(selected.created_at) },
  ]
}

const parentName = (b: ShadowDayBooking) => `${b.first_name} ${b.last_name}`

export function ShadowDayBookingsView({ bookings }: { bookings: ShadowDayBooking[] }) {
  const [selected, setSelected] = useState<ShadowDayBooking | null>(null)
  const [thankYouSending, setThankYouSending] = useState(false)
  const [thankYouSent, setThankYouSent] = useState(false)
  const newsletter = useEmailSend('Failed to send')
  const notify = useNotify()
  const shown = useLatched(selected)

  const paidCount = bookings.filter(b => b.payment_status === 'paid').length
  const pendingCount = bookings.filter(b => b.payment_status === 'pending').length

  async function handleSendThankYou() {
    if (!selected) return
    const booking = selected
    setThankYouSending(true)
    let res: { success: boolean; error?: string }
    try {
      res = await sendShadowDayThankYouEmail({
        firstName: booking.first_name,
        childName: booking.child_name,
        email: booking.email,
      })
    } catch (e) {
      res = { success: false, error: e instanceof Error ? e.message : undefined }
    }
    setThankYouSending(false)
    if (res.success) setThankYouSent(true)
    notify(res.success ? {} : { error: res.error ?? 'Failed to send' }, {
      success: `Thank-you email sent · ${parentName(booking)}`,
      error: `Couldn't send thank-you email · ${parentName(booking)}`,
      retry: handleSendThankYou,
    })
  }

  function handleSendWeekElevenNewsletter() {
    if (!selected || !selected.email) return
    const booking = selected
    newsletter.run(
      () =>
        sendSchoolYearWeekElevenNewsletterEmail({
          g1FullName: parentName(booking),
          childLegalName: booking.child_name,
          email: booking.email,
        }),
      'Week Eleven newsletter',
      parentName(booking),
    )
  }

  function closePanel() {
    setSelected(null)
    setThankYouSent(false)
    newsletter.reset()
  }

  const columns: DataColumn<ShadowDayBooking>[] = [
    { key: 'date', label: 'Shadow Date', width: '10rem', render: (b) => <span className="whitespace-nowrap font-extrabold">{formatShadowDate(b.shadow_date)}</span> },
    { key: 'parent', label: 'Parent', render: (b) => <span className="font-bold">{parentName(b)}</span> },
    { key: 'child', label: 'Child', render: (b) => b.child_name },
    { key: 'grade', label: 'Grade', width: '7rem', render: (b) => b.child_grade ?? '—' },
    { key: 'payment', label: 'Payment', width: '6.5rem', render: (b) => <PaymentPill status={b.payment_status} /> },
    {
      key: 'referral',
      label: 'Referral',
      render: (b) => (
        <span className="text-[var(--sf-soft)]">
          {b.referral_source ? (REFERRAL_LABELS[b.referral_source] ?? b.referral_source) : '—'}
        </span>
      ),
    },
    { key: 'booked', label: 'Booked At', width: '11rem', render: (b) => <span className="whitespace-nowrap text-[var(--sf-soft)]">{formatCreatedAt(b.created_at)}</span> },
  ]

  return (
    <div className="flex flex-col gap-6">
      {/* Header */}
      <MarketingHeader
        title="Shadow Day Bookings"
        subtitle="All shadow day bookings submitted by families, including payment status."
      />

      {/* Stats */}
      <MarketingStats
        label="Shadow Day totals"
        stats={[
          { label: 'Total Bookings', value: bookings.length },
          { label: 'Paid', value: paidCount, tint: 'sky' },
          { label: 'Pending Payment', value: pendingCount, tint: 'butter' },
        ]}
      />

      {bookings.length === 0 ? (
        <MarketingEmpty>No shadow day bookings yet.</MarketingEmpty>
      ) : (
        <DataTable
          caption="Shadow Day bookings"
          columns={columns}
          rows={bookings}
          rowKey={(b) => b.id}
          rowLabel={(b) => `Open booking · ${parentName(b)}`}
          onRowClick={(b) => {
            if (b.id !== selected?.id) {
              setThankYouSent(false)
              newsletter.reset()
            }
            setSelected(b)
          }}
          activeKey={selected?.id ?? null}
          cardsBelow="lg"
          renderCard={(b) => (
            <div className="flex flex-col gap-1.5">
              <div className="flex items-start justify-between gap-2">
                <p className="min-w-0 truncate text-[15px] font-extrabold">{formatShadowDate(b.shadow_date)}</p>
                <PaymentPill status={b.payment_status} />
              </div>
              <p className="truncate text-sm font-semibold">
                {parentName(b)}
                <span className="font-normal text-[var(--sf-soft)]"> · {b.child_name}{b.child_grade ? ` (${b.child_grade})` : ''}</span>
              </p>
              <p className="text-xs font-semibold text-[var(--sf-soft)]">Booked {formatCreatedAt(b.created_at)}</p>
            </div>
          )}
        />
      )}

      {/* Detail sheet */}
      <AdminSheet
        isOpen={!!selected}
        onClose={closePanel}
        title={shown ? parentName(shown) : ''}
        icon="🎒"
        note="Shadow Day Booking"
      >
        {shown && (
          <>
            <SheetSection title="Booking" action={<PaymentPill status={shown.payment_status} />}>
              <SheetFieldGrid>
                {bookingDetailFields(shown).map(({ label, value }) => (
                  <SheetField key={label} label={label} value={value} />
                ))}
              </SheetFieldGrid>
            </SheetSection>

            <SheetSection title="Outreach">
              <SendButton
                label="Send Thank You Email"
                sentLabel="Thank You Sent ✓"
                sending={thankYouSending}
                sent={thankYouSent}
                onClick={handleSendThankYou}
              />
              <SendButton
                label="Send School Year Week Eleven Newsletter"
                sentLabel="Newsletter Sent ✓"
                sending={newsletter.sending}
                sent={newsletter.sent}
                error={newsletter.error}
                onClick={handleSendWeekElevenNewsletter}
              />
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
