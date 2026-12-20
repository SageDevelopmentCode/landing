'use client'

import { useState } from 'react'
import AdminSheet from '../_garden/AdminSheet'
import { SheetField, SheetSection } from '../_garden/sheetParts'

type EmailAttachment = {
  attachmentName: string
  attachmentSize: number
  attachmentPath: string
}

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
  attachments?: EmailAttachment[]
}

interface EmailDetailSidebarProps {
  email: ZohoEmailContent | null
  onClose: () => void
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

function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`
}

export function EmailDetailSidebar({ email: openEmail, onClose }: EmailDetailSidebarProps) {
  // Keep the last email while the sheet animates closed, so focus returns to its row.
  const [email, setEmail] = useState(openEmail)
  if (openEmail && openEmail !== email) setEmail(openEmail)
  if (!email) return null

  const sentAt = timeAgo(Number(email.time))

  return (
    <AdminSheet
      isOpen={!!openEmail}
      onClose={onClose}
      title="Email Details"
      icon="✉️"
      note={email.subject}
    >
      <SheetSection title="Message Info">
        <SheetField label="To" value={email.toAddress} />
        <SheetField label="From" value={email.fromAddress} />
        {email.ccAddress && <SheetField label="CC" value={email.ccAddress} />}
        {email.bccAddress && <SheetField label="BCC" value={email.bccAddress} />}
        <SheetField label="Subject" value={email.subject} />
        <SheetField label="Sent" value={sentAt} />
      </SheetSection>

      <SheetSection title="Body">
        <iframe
          srcDoc={email.content}
          sandbox="allow-same-origin"
          className="h-[400px] min-h-[200px] w-full rounded-[16px] bg-white ring-1 ring-[var(--sf-ink)]/10"
          title="Email body"
        />
      </SheetSection>

      {email.hasAttachment && email.attachments && email.attachments.length > 0 && (
        <SheetSection title="Attachments">
          <ul className="flex flex-col gap-1.5">
            {email.attachments.map((att, i) => (
              <li
                key={i}
                className="flex items-center justify-between gap-3 rounded-[14px] bg-[var(--sf-cream)] px-3 py-2"
              >
                <span className="min-w-0 truncate text-sm font-semibold">{att.attachmentName}</span>
                <span className="shrink-0 text-xs font-bold text-[var(--sf-soft)]">{formatBytes(att.attachmentSize)}</span>
              </li>
            ))}
          </ul>
        </SheetSection>
      )}
    </AdminSheet>
  )
}
