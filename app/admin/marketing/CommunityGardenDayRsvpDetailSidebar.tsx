'use client'

import AdminSheet from '../_garden/AdminSheet'
import { SheetField, SheetFieldGrid, SheetSection, SendButton } from '../_garden/sheetParts'
import { RsvpStatusPill, useEmailSend } from './marketingParts'
import { EmailThread } from '../components/EmailThread'
import { sendCommunityGardenDayThankYouExistingFamilyEmail } from '../../actions/sendCommunityGardenDayThankYouExistingFamilyEmail'
import { sendCommunityGardenDayThankYouNewFamilyEmail } from '../../actions/sendCommunityGardenDayThankYouNewFamilyEmail'
import type { CommunityGardenDayRsvp } from './page'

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

function formatDate(iso: string) {
  return new Date(iso).toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
  })
}

interface CommunityGardenDayRsvpDetailSidebarProps {
  rsvp: CommunityGardenDayRsvp
  onClose: () => void
  /** Lets the caller keep the sheet mounted while it closes (focus returns). Defaults to open. */
  isOpen?: boolean
}

export function CommunityGardenDayRsvpDetailSidebar({
  rsvp,
  onClose,
  isOpen = true,
}: CommunityGardenDayRsvpDetailSidebarProps) {
  const existing = useEmailSend('Failed to send')
  const fresh = useEmailSend('Failed to send')

  function handleSendExistingThankYou() {
    existing.run(
      () => sendCommunityGardenDayThankYouExistingFamilyEmail({ parentName: rsvp.parent_name, email: rsvp.email }),
      'Thank-you (existing family)',
      rsvp.parent_name,
    )
  }

  function handleSendNewThankYou() {
    fresh.run(
      () => sendCommunityGardenDayThankYouNewFamilyEmail({ parentName: rsvp.parent_name, email: rsvp.email }),
      'Thank-you (new family)',
      rsvp.parent_name,
    )
  }

  return (
    <AdminSheet isOpen={isOpen} onClose={onClose} title={rsvp.parent_name} icon="🌻" note="Community Garden Day">
      <SheetSection title="RSVP Details" action={<RsvpStatusPill status={rsvp.status} />}>
        <SheetFieldGrid>
          <SheetField label="Parent" value={rsvp.parent_name} />
          <SheetField label="Email" value={rsvp.email} />
          <SheetField label="Phone" value={rsvp.phone ?? '—'} />
          <SheetField label="Adults" value={rsvp.adults_attending} />
          <SheetField label="Children" value={rsvp.children_attending} />
          <SheetField
            label="Sage Field Family"
            value={FAMILY_LABELS[rsvp.is_sage_field_family] ?? rsvp.is_sage_field_family}
          />
          <SheetField
            label="How Heard"
            value={rsvp.hear_about_us ? (HEAR_LABELS[rsvp.hear_about_us] ?? rsvp.hear_about_us) : '—'}
          />
          <SheetField label="Status" value={rsvp.status} />
        </SheetFieldGrid>
        <SheetField label="Notes" value={rsvp.notes ?? '—'} />
        <SheetField label="Submitted" value={formatDate(rsvp.created_at)} />
      </SheetSection>

      <SheetSection title="Outreach">
        <div className="flex flex-col gap-2">
          <SendButton
            label="Send Thank You (Existing Family)"
            sending={existing.sending}
            sent={existing.sent}
            error={existing.error}
            onClick={handleSendExistingThankYou}
          />
          <SendButton
            label="Send Thank You (New Family)"
            sending={fresh.sending}
            sent={fresh.sent}
            error={fresh.error}
            onClick={handleSendNewThankYou}
          />
        </div>
      </SheetSection>

      <SheetSection title="Email History">
        <EmailThread emailAddress={rsvp.email} />
      </SheetSection>
    </AdminSheet>
  )
}
