'use client'

import AdminSheet from '../_garden/AdminSheet'
import { SheetField, SheetFieldGrid, SheetSection, SendButton } from '../_garden/sheetParts'
import { StatusPill } from '../_garden/status'
import { useEmailSend } from './marketingParts'
import { EmailThread } from '../components/EmailThread'
import { sendSchoolYearWeekElevenNewsletterEmail } from '@/app/actions/sendSchoolYearWeekElevenNewsletterEmail'
import type { SchoolYearFieldFridaySignup } from '@/app/lib/admin-school-year-field-friday-signups'

function formatDate(iso: string) {
  return new Date(iso).toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
  })
}

function formatFridayDate(dateStr: string) {
  const [y, m, d] = dateStr.split('-').map(Number)
  return new Date(y, m - 1, d).toLocaleDateString('en-US', {
    weekday: 'short',
    month: 'short',
    day: 'numeric',
    year: 'numeric',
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

const REFERRAL_LABELS: Record<string, string> = {
  google: 'Google',
  social_media: 'Social Media',
  friend_family: 'Friend / Family',
  flyer: 'Flyer / Poster',
  other: 'Other',
}

const SOURCE_LABELS: Record<SchoolYearFieldFridaySignup['signupSource'], string> = {
  parent_portal: 'Parent portal',
  friday_page: '/friday page',
  both: 'Parent portal + /friday',
}

const PROGRAM_LABELS: Record<string, string> = {
  field_friday: 'Field Friday',
  friday_page: '/friday page',
  school_year_26_27: 'School Year',
  both: 'Summer + School Year',
  summer_26: 'Summer',
  aftercare: 'Aftercare',
  homeschool_drop_in: 'Homeschool Drop-In',
}

interface FieldFridaySignupDetailSidebarProps {
  signup: SchoolYearFieldFridaySignup
  onClose: () => void
  /** Lets the caller keep the sheet mounted while it closes (focus returns). Defaults to open. */
  isOpen?: boolean
}

export function FieldFridaySignupDetailSidebar({
  signup,
  onClose,
  isOpen = true,
}: FieldFridaySignupDetailSidebarProps) {
  const newsletter = useEmailSend('Failed to send')
  const who = signup.parentName ?? signup.parentEmail ?? signup.childName

  function handleSendWeekElevenNewsletter() {
    if (!signup.parentEmail) return
    const email = signup.parentEmail
    newsletter.run(
      () =>
        sendSchoolYearWeekElevenNewsletterEmail({
          g1FullName: signup.parentName ?? 'Friend',
          childLegalName: signup.childName,
          email,
        }),
      'Week Eleven newsletter',
      who,
    )
  }

  const paid = signup.paymentStatus === 'paid'

  return (
    <AdminSheet
      isOpen={isOpen}
      onClose={onClose}
      title={signup.parentName ?? signup.parentEmail ?? 'Field Friday signup'}
      icon="🌳"
      note={signup.childName}
    >
      <SheetSection
        title="Signup Details"
        action={<StatusPill tint={paid ? 'mint' : 'butter'} size="xs">{paid ? 'Paid' : 'Pending'}</StatusPill>}
      >
        <SheetFieldGrid>
          <SheetField label="Parent" value={signup.parentName ?? '—'} />
          <SheetField label="Email" value={signup.parentEmail ?? '—'} />
          <SheetField label="Phone" value={signup.phone ?? '—'} />
          <SheetField label="Child" value={signup.childName} />
          <SheetField label="Source" value={SOURCE_LABELS[signup.signupSource]} />
          <SheetField label="Payment" value={paid ? 'Paid' : 'Pending'} />
          <SheetField
            label="Program"
            value={signup.program ? (PROGRAM_LABELS[signup.program] ?? signup.program) : '—'}
          />
          <SheetField
            label="Referral"
            value={
              signup.referralSource
                ? (REFERRAL_LABELS[signup.referralSource] ?? signup.referralSource)
                : '—'
            }
          />
        </SheetFieldGrid>
        <div className="flex min-w-0 flex-col gap-0.5">
          <span className="text-xs font-bold text-[var(--sf-soft)]">Paid Field Fridays</span>
          {signup.paidFridays.length > 0 ? (
            <ul className="flex flex-wrap gap-1.5 pt-1">
              {signup.paidFridays.map((d) => (
                <li key={d}>
                  <StatusPill tint="mint" size="xs">{formatFridayDate(d)}</StatusPill>
                </li>
              ))}
            </ul>
          ) : (
            <span className="text-[15px] font-semibold">
              {signup.paymentStatus === 'pending' ? '— (payment pending)' : '—'}
            </span>
          )}
        </div>
        <SheetField label="Last Activity" value={formatDate(signup.lastPaymentAt)} />
      </SheetSection>

      {signup.fridayPageRegistrationId != null && (
        <SheetSection title="Registration responses">
          <SheetFieldGrid>
            <SheetField label="Child Age" value={signup.childAge != null ? String(signup.childAge) : '—'} />
            <SheetField
              label="Emergency Contact"
              value={formatEmergencyContact(signup.emergencyName, signup.emergencyPhone)}
            />
            <SheetField label="Outdoor Activity Consent" value={signup.consentOutdoor ? '✅ Given' : '❌ Not given'} />
            <SheetField
              label="Photo / Social Media Consent"
              value={signup.consentPhoto ? '✅ Authorized' : '❌ Not authorized'}
            />
          </SheetFieldGrid>
          <SheetField label="Signature" value={signup.signatureName ?? '—'} />
          <SheetField label="Notes" value={signup.notes ?? '—'} />
        </SheetSection>
      )}

      <SheetSection title="Outreach">
        <SendButton
          label="Send School Year Week Eleven Newsletter"
          sending={newsletter.sending}
          sent={newsletter.sent}
          error={newsletter.error}
          disabled={!signup.parentEmail}
          title={!signup.parentEmail ? 'No parent email on file' : undefined}
          onClick={handleSendWeekElevenNewsletter}
        />
      </SheetSection>

      {signup.parentEmail && (
        <SheetSection title="Email History">
          <EmailThread emailAddress={signup.parentEmail} />
        </SheetSection>
      )}
    </AdminSheet>
  )
}
