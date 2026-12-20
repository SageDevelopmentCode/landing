'use client'

import { useState, useEffect } from 'react'
import { Paperclip } from 'lucide-react'
import { Spinner } from '@/app/parent/_garden/ui'
import { GardenScope } from '../_garden/GardenScope'

interface EmailMessage {
  messageId: string
  fromAddress: string
  toAddress: string
  ccAddress?: string
  bccAddress?: string
  subject: string
  content: string
  summary: string
  time: number | string
  hasAttachment: boolean
  attachments?: Array<{
    attachmentName: string
    attachmentSize: number
    attachmentPath: string
  }>
}

interface EmailThreadProps {
  emailAddress: string
}

/** Zoho email history with one address. Self-scoped Garden, so it also renders inside legacy drawers. */
export function EmailThread(props: EmailThreadProps) {
  return (
    <GardenScope>
      <EmailThreadBody {...props} />
    </GardenScope>
  )
}

function EmailThreadBody({ emailAddress }: EmailThreadProps) {
  const [emails, setEmails] = useState<EmailMessage[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [expandedEmails, setExpandedEmails] = useState<Set<string>>(new Set())

  useEffect(() => {
    async function loadEmailThread() {
      try {
        setLoading(true)
        setError(null)

        const response = await fetch(`/api/zoho/thread?email=${encodeURIComponent(emailAddress)}`)

        if (!response.ok) {
          const errorData = await response.json()
          throw new Error(errorData.message || 'Failed to fetch email thread')
        }

        const data = await response.json()
        setEmails(data.data || [])
      } catch (err) {
        console.error('Error loading email thread:', err)
        setError(err instanceof Error ? err.message : 'Failed to load emails')
      } finally {
        setLoading(false)
      }
    }

    loadEmailThread()
  }, [emailAddress])

  const toggleEmail = (messageId: string) => {
    setExpandedEmails((prev) => {
      const next = new Set(prev)
      if (next.has(messageId)) {
        next.delete(messageId)
      } else {
        next.add(messageId)
      }
      return next
    })
  }

  const formatDate = (raw: number | string) => {
    // Zoho timestamps are in milliseconds (the API sends them as strings)
    const timestamp = Number(raw)
    const now = Date.now()
    const emailDate = new Date(timestamp)
    const diffMs = now - timestamp
    const diffSeconds = Math.floor(diffMs / 1000)
    const diffMinutes = Math.floor(diffSeconds / 60)
    const diffHours = Math.floor(diffMinutes / 60)
    const diffDays = Math.floor(diffHours / 24)

    // Relative time
    if (diffSeconds < 60) {
      return 'Just now'
    } else if (diffMinutes < 60) {
      return `${diffMinutes} ${diffMinutes === 1 ? 'minute' : 'minutes'} ago`
    } else if (diffHours < 24) {
      return `${diffHours} ${diffHours === 1 ? 'hour' : 'hours'} ago`
    } else if (diffDays < 7) {
      return `${diffDays} ${diffDays === 1 ? 'day' : 'days'} ago`
    } else {
      // For older emails, show the date
      return emailDate.toLocaleDateString('en-US', {
        month: 'short',
        day: 'numeric',
        year: 'numeric',
      })
    }
  }

  const stripHtml = (html: string) => {
    const tmp = document.createElement('DIV')
    tmp.innerHTML = html
    return tmp.textContent || tmp.innerText || ''
  }

  if (loading) {
    return (
      <div className="flex items-center justify-center gap-2 rounded-[20px] bg-[var(--sf-cream)] p-4 ring-1 ring-[var(--sf-ink)]/[0.06]" role="status">
        <Spinner className="h-4 w-4 text-[var(--sf-sage)]" />
        <p className="text-sm font-semibold text-[var(--sf-soft)]">Loading email thread...</p>
      </div>
    )
  }

  if (error) {
    return (
      <div className="rounded-[20px] bg-[var(--sf-butter)]/60 p-4" role="status">
        <p className="text-sm font-bold text-[#7a5b00]">
          {error.includes('not configured')
            ? 'Zoho Mail is not configured. Email thread unavailable.'
            : `Error loading emails: ${error}`}
        </p>
      </div>
    )
  }

  if (emails.length === 0) {
    return (
      <div className="rounded-[20px] bg-[var(--sf-cream)] p-4 text-center ring-1 ring-[var(--sf-ink)]/[0.06]">
        <p className="text-sm font-semibold text-[var(--sf-soft)]">No email history found with this contact.</p>
      </div>
    )
  }

  return (
    <ul className="flex flex-col gap-2.5">
      {emails.map((email) => {
        const isExpanded = expandedEmails.has(email.messageId)
        // Safely check if email is sent (from sagefield.co) or received
        const fromAddr = email.fromAddress?.toLowerCase() || ''
        const isSent = fromAddr.includes('sagefield')
        const bodyId = `email-${email.messageId}`

        return (
          <li
            key={email.messageId}
            className={`overflow-hidden rounded-[20px] ring-1 ring-[var(--sf-ink)]/[0.06] ${
              isSent ? 'bg-[var(--sf-mint)]/35 sm:ml-6' : 'bg-[var(--sf-cream)] sm:mr-6'
            }`}
          >
            <button
              type="button"
              onClick={() => toggleEmail(email.messageId)}
              aria-expanded={isExpanded}
              aria-controls={bodyId}
              className="block w-full p-3.5 text-left transition hover:bg-white/50 focus-visible:bg-white/60 focus-visible:outline-none cursor-pointer"
            >
              <span className="mb-1.5 flex items-center justify-between gap-2">
                <span className="flex min-w-0 items-center gap-2">
                  <span
                    className={`rounded-full px-2 py-0.5 text-[11px] font-extrabold ${
                      isSent ? 'bg-[var(--sf-butter)] text-[#7a5b00]' : 'bg-[var(--sf-sky)] text-[#2d5d86]'
                    }`}
                  >
                    {isSent ? 'Sent' : 'Received'}
                  </span>
                  <span className="truncate text-xs font-bold text-[var(--sf-soft)]">{formatDate(email.time)}</span>
                </span>
                {email.hasAttachment && (
                  <Paperclip className="h-4 w-4 shrink-0 text-[var(--sf-soft)]" aria-label="Has attachment" />
                )}
              </span>
              <span className="block text-sm font-extrabold text-[var(--sf-sage-deep)]">{email.subject || '(No subject)'}</span>
              <span className="mb-1.5 block truncate text-xs font-semibold text-[var(--sf-soft)]">
                {isSent ? `To: ${email.toAddress || 'Unknown'}` : `From: ${email.fromAddress || 'Unknown'}`}
              </span>
              {!isExpanded ? (
                <span className="line-clamp-2 text-sm font-semibold text-[var(--sf-ink)]">
                  {stripHtml(email.summary || email.content || 'No preview available')}
                </span>
              ) : null}
              <span className="mt-2 block text-center text-xs font-bold text-[var(--sf-soft)]/80">
                {isExpanded ? '▲ Click to collapse' : '▼ Click to expand'}
              </span>
            </button>
            {isExpanded ? (
              <div id={bodyId} className="border-t border-[var(--sf-ink)]/[0.08] bg-white/70 px-3.5 pb-3.5 pt-3">
                <div
                  className="prose prose-sm max-w-none break-words text-sm text-[var(--sf-ink)] [&_a]:text-[var(--sf-sage-deep)] [&_a]:underline [&_img]:max-w-full"
                  dangerouslySetInnerHTML={{ __html: email.content || '<p>No content available</p>' }}
                />
                {email.attachments && email.attachments.length > 0 && (
                  <div className="mt-3 border-t border-[var(--sf-ink)]/[0.08] pt-3">
                    <p className="mb-2 text-xs font-extrabold text-[var(--sf-soft)]">Attachments:</p>
                    <ul className="space-y-1">
                      {email.attachments.map((attachment, idx) => (
                        <li key={idx} className="text-xs font-semibold text-[var(--sf-ink)]">
                          📎 {attachment.attachmentName} ({Math.round(attachment.attachmentSize / 1024)}KB)
                        </li>
                      ))}
                    </ul>
                  </div>
                )}
              </div>
            ) : null}
          </li>
        )
      })}
    </ul>
  )
}
