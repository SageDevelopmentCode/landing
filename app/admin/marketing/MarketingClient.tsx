'use client'

import { useState, useEffect } from 'react'
import { useRouter } from 'next/navigation'
import { AdminPage } from '../_garden/AdminPage'
import { DataTable, type DataColumn } from '../_garden/table'
import { MarketingEmpty, MarketingHeader } from './marketingParts'
import { OpenHouseTable } from './OpenHouseTable'
import { TourUnavailabilityView } from './TourUnavailabilityView'
import { InfoSessionTable } from './InfoSessionTable'
import { InfoSessionFAQView } from './InfoSessionFAQView'
import { ShadowDayBookingsView } from './ShadowDayBookingsView'
import { FieldFridaySignupsView } from './FieldFridaySignupsView'
import { TestimonialsView } from './TestimonialsView'
import { MeetMissJoyRSVPsView } from './MeetMissJoyRSVPsView'
import { CommunityGardenDayRSVPsView } from './CommunityGardenDayRSVPsView'
import { EmailDetailSidebar } from '../components/EmailDetailSidebar'
import { ReferralsClient } from '../referrals/ReferralsClient'
import { FeedbackView } from '../parents/feedback/FeedbackView'
import type {
  OpenHouseRsvp,
  TourBooking,
  InfoSessionRsvp,
  ShadowDayBooking,
  Testimonial,
  MeetMissJoyRsvp,
  CommunityGardenDayRsvp,
  AdminReferral,
  ParentFeedback,
  MarketingTab,
  SchoolYearFieldFridaySignup,
} from './page'
import type { TourUnavailability } from '@/app/actions/tourUnavailability'

type ZohoEmailContent = {
  messageId: string
  fromAddress: string
  toAddress: string
  ccAddress?: string
  bccAddress?: string
  subject: string
  content: string
  summary: string
  time: string
  hasAttachment: boolean
  attachments?: { attachmentName: string; attachmentSize: number; attachmentPath: string }[]
}

function timeAgo(ms: number): string {
  const diff = Date.now() - ms
  const seconds = Math.floor(diff / 1000)
  const minutes = Math.floor(seconds / 60)
  const hours   = Math.floor(minutes / 60)
  const days    = Math.floor(hours / 24)
  const months  = Math.floor(days / 30)
  const years   = Math.floor(days / 365)

  const rtf = new Intl.RelativeTimeFormat('en', { numeric: 'auto' })

  if (seconds < 60)  return rtf.format(-seconds, 'second')
  if (minutes < 60)  return rtf.format(-minutes, 'minute')
  if (hours < 24)    return rtf.format(-hours,   'hour')
  if (days < 30)     return rtf.format(-days,    'day')
  if (months < 12)   return rtf.format(-months,  'month')
  return rtf.format(-years, 'year')
}

const EMAIL_COLUMNS: DataColumn<ZohoEmailContent>[] = [
  { key: 'to', label: 'To', render: (e) => <span className="block max-w-[200px] truncate font-extrabold">{e.toAddress}</span> },
  { key: 'subject', label: 'Subject', render: (e) => <span className="block max-w-[260px] truncate">{e.subject}</span> },
  { key: 'preview', label: 'Preview', render: (e) => <span className="block max-w-[300px] truncate text-[var(--sf-soft)]">{e.summary}</span> },
  { key: 'date', label: 'Date', width: '8rem', render: (e) => <span className="whitespace-nowrap text-[var(--sf-soft)]">{timeAgo(Number(e.time))}</span> },
]

function EmailsView() {
  const [emails, setEmails] = useState<ZohoEmailContent[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [selectedEmail, setSelectedEmail] = useState<ZohoEmailContent | null>(null)

  useEffect(() => {
    async function load() {
      try {
        const res = await fetch('/api/zoho/emails')
        if (!res.ok) throw new Error(`Failed to fetch emails (${res.status})`)
        const json = await res.json()
        setEmails(json.data ?? [])
      } catch (err) {
        setError(err instanceof Error ? err.message : 'Unknown error')
      } finally {
        setLoading(false)
      }
    }
    load()
  }, [])

  return (
    <div className="flex flex-col gap-6">
      <MarketingHeader title="Sent Emails" subtitle="All emails sent via Zoho Mail" />

      {loading && (
        <div className="flex flex-col gap-2" aria-busy="true" aria-label="Loading emails">
          {Array.from({ length: 6 }).map((_, i) => (
            <div key={i} className="h-12 animate-pulse rounded-[18px] bg-[var(--sf-mint)]/50" />
          ))}
        </div>
      )}

      {!loading && error && (
        <div role="alert" className="rounded-[22px] bg-[var(--sf-coral)]/20 px-5 py-4 text-sm font-bold text-[var(--sf-coral-deep)]">
          {error}
        </div>
      )}

      {!loading && !error && emails.length === 0 && <MarketingEmpty>No sent emails found.</MarketingEmpty>}

      {!loading && !error && emails.length > 0 && (
        <DataTable
          caption="Sent emails"
          columns={EMAIL_COLUMNS}
          rows={emails}
          rowKey={(e) => e.messageId}
          rowLabel={(e) => `Open email · ${e.subject}`}
          onRowClick={setSelectedEmail}
          activeKey={selectedEmail?.messageId ?? null}
          renderCard={(e) => (
            <div className="flex flex-col gap-1">
              <div className="flex items-start justify-between gap-2">
                <p className="min-w-0 truncate text-[15px] font-extrabold">{e.subject}</p>
                <span className="shrink-0 text-xs font-semibold text-[var(--sf-soft)]">{timeAgo(Number(e.time))}</span>
              </div>
              <p className="truncate text-sm font-semibold">{e.toAddress}</p>
              <p className="line-clamp-2 text-sm text-[var(--sf-soft)]">{e.summary}</p>
            </div>
          )}
        />
      )}

      <EmailDetailSidebar email={selectedEmail} onClose={() => setSelectedEmail(null)} />
    </div>
  )
}

const subMenuItems: { id: MarketingTab; label: string; sublabel: string }[] = [
  { id: 'open-house', label: 'Open House', sublabel: 'April 25' },
  { id: 'tour-unavailability', label: 'Campus Tours', sublabel: 'Manage availability' },
  { id: 'shadow-day', label: 'Shadow Days', sublabel: 'Bookings & payments' },
  { id: 'field-friday-signups', label: 'Field Friday', sublabel: 'School-year signups' },
  { id: 'referrals', label: 'Referrals', sublabel: 'Referral program' },
  { id: 'parent-feedback', label: 'Parent Feedback', sublabel: 'Parent submissions' },
  { id: 'info-session', label: 'Info Session', sublabel: 'April 18 RSVPs' },
  { id: 'meet-miss-joy', label: 'Meet Miss Joy', sublabel: 'July 13 RSVPs' },
  { id: 'community-garden-day', label: 'Community Garden Day', sublabel: 'Aug 27 RSVPs' },
  { id: 'info-session-faq', label: 'Session FAQ', sublabel: 'April 18 prep' },
  { id: 'testimonials', label: 'Testimonials', sublabel: 'Parent submissions' },
  { id: 'emails', label: 'Sent Emails', sublabel: 'Via Zoho Mail' },
]

export function MarketingClient({
  initialTab,
  rsvps,
  tourUnavailability,
  tourBookings,
  enrolledEmailsArr,
  infoSessionRsvps,
  shadowDayBookings,
  fieldFridaySignups,
  testimonials,
  meetMissJoyRsvps,
  communityGardenDayRsvps,
  referrals,
  feedback,
  updateReferralStatus,
}: {
  initialTab: MarketingTab
  rsvps: OpenHouseRsvp[]
  tourUnavailability: TourUnavailability[]
  tourBookings: TourBooking[]
  enrolledEmailsArr: { email: string; status: string }[]
  infoSessionRsvps: InfoSessionRsvp[]
  shadowDayBookings: ShadowDayBooking[]
  fieldFridaySignups: SchoolYearFieldFridaySignup[]
  testimonials: Testimonial[]
  meetMissJoyRsvps: MeetMissJoyRsvp[]
  communityGardenDayRsvps: CommunityGardenDayRsvp[]
  referrals: AdminReferral[]
  feedback: ParentFeedback[]
  updateReferralStatus: (id: string, status: string) => Promise<void>
}) {
  const router = useRouter()
  const [active, setActive] = useState<MarketingTab>(initialTab)

  useEffect(() => {
    setActive(initialTab)
  }, [initialTab])

  function selectTab(tab: MarketingTab) {
    setActive(tab)
    router.replace(`/admin/marketing?tab=${tab}`, { scroll: false })
  }

  return (
    <AdminPage width="wide">
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-[220px_minmax(0,1fr)] lg:gap-10">
        {/* Sub-sidebar */}
        <aside className="min-w-0 lg:sticky lg:top-6 lg:self-start">
          <p className="mb-2 px-1 text-xs font-extrabold uppercase tracking-[0.12em] text-[var(--sf-soft)]">Marketing</p>
          <nav
            aria-label="Marketing sections"
            className="-mx-4 flex gap-2 overflow-x-auto px-4 pb-1 [scrollbar-width:none] sm:-mx-6 sm:px-6 lg:mx-0 lg:flex-col lg:gap-1 lg:overflow-visible lg:px-0 [&::-webkit-scrollbar]:hidden"
          >
            {subMenuItems.map((item) => {
              const isActive = active === item.id
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => selectTab(item.id)}
                  aria-current={isActive ? 'page' : undefined}
                  className={`shrink-0 cursor-pointer rounded-full px-4 py-2 text-left leading-tight transition focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-[var(--sf-sky)] lg:rounded-[18px] lg:px-3.5 lg:py-2.5 ${
                    isActive
                      ? 'bg-[var(--sf-ink)] text-white lg:bg-[var(--sf-mint)] lg:text-[var(--sf-sage-deep)]'
                      : 'bg-white text-[var(--sf-ink)] ring-1 ring-[var(--sf-ink)]/10 hover:ring-[var(--sf-ink)]/25 lg:bg-transparent lg:ring-0 lg:hover:bg-white'
                  }`}
                >
                  <span className="block whitespace-nowrap text-sm font-extrabold">{item.label}</span>
                  <span className={`hidden text-xs font-semibold lg:block ${isActive ? 'text-[var(--sf-sage-deep)]/80' : 'text-[var(--sf-soft)]'}`}>
                    {item.sublabel}
                  </span>
                </button>
              )
            })}
          </nav>
        </aside>

        {/* Main content */}
        <div className="min-w-0">
          {active === 'open-house' && (
            <div className="flex flex-col gap-6">
              <MarketingHeader title="Open House — April 25" subtitle="RSVPs from the landing page form" />
              <OpenHouseTable rsvps={rsvps} enrolledEmailsArr={enrolledEmailsArr} />
            </div>
          )}

          {active === 'tour-unavailability' && (
            <TourUnavailabilityView initial={tourUnavailability} tourBookings={tourBookings} />
          )}

          {active === 'shadow-day' && (
            <ShadowDayBookingsView bookings={shadowDayBookings} />
          )}

          {active === 'field-friday-signups' && (
            <div className="flex flex-col gap-6">
              <MarketingHeader
                title="Field Friday Signups"
                subtitle="Parent portal Field Friday tuition and /friday page registrations"
              />
              <FieldFridaySignupsView signups={fieldFridaySignups} />
            </div>
          )}

          {active === 'referrals' && (
            <div className="flex flex-col gap-6">
              <MarketingHeader
                title="Referrals"
                subtitle={`${referrals.length} total · ${referrals.filter((r) => r.status === 'applied').length} pending review`}
              />
              <ReferralsClient referrals={referrals} updateReferralStatus={updateReferralStatus} />
            </div>
          )}

          {active === 'parent-feedback' && (
            <div className="flex flex-col gap-6">
              <MarketingHeader
                title="Parent Feedback"
                subtitle={`${feedback.length} submission${feedback.length !== 1 ? 's' : ''}`}
              />
              <FeedbackView feedback={feedback} />
            </div>
          )}

          {active === 'info-session' && (
            <div className="flex flex-col gap-6">
              <MarketingHeader title="Info Session — April 18" subtitle="RSVPs from the parent info session form" />
              <InfoSessionTable rsvps={infoSessionRsvps} />
            </div>
          )}

          {active === 'meet-miss-joy' && (
            <div className="flex flex-col gap-6">
              <MarketingHeader title="Meet Miss Joy — July 13" subtitle="RSVPs from the Meet Miss Joy event page" />
              <MeetMissJoyRSVPsView rsvps={meetMissJoyRsvps} />
            </div>
          )}

          {active === 'community-garden-day' && (
            <div className="flex flex-col gap-6">
              <MarketingHeader title="Community Garden Day — August 27" subtitle="RSVPs from the /community page" />
              <CommunityGardenDayRSVPsView rsvps={communityGardenDayRsvps} />
            </div>
          )}

          {active === 'info-session-faq' && <InfoSessionFAQView />}

          {active === 'testimonials' && <TestimonialsView testimonials={testimonials} />}

          {active === 'emails' && <EmailsView />}
        </div>
      </div>
    </AdminPage>
  )
}
