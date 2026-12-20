'use client'

import { useId, useState } from 'react'
import { EmailThread } from '../components/EmailThread'
import AdminSheet from '../_garden/AdminSheet'
import { SheetSection } from '../_garden/sheetParts'
import { EMAIL_SEND_TINT, StatusPill, tintFor } from '../_garden/status'
import { useNotify } from '../_garden/feedback'
import { Spinner, btnGhostSm, btnSageSm, linkSoft } from '@/app/parent/_garden/ui'
import { inputCls } from '@/app/parent/_garden/fields'

type Transaction = {
  id: string
  stripe_session_id: string
  payment_type: string
  status: string
  amount_cents: number
  payer_email: string | null
  payer_name: string | null
  application_id: string | null
  parent_id: string | null
  metadata: Record<string, unknown> | null
  created_at: string
}

type EmailLog = {
  id: string
  application_id: string | null
  to_address: string
  subject: string
  status: 'success' | 'error'
  error_message: string | null
  sent_at: string
}

const PAYMENT_TYPE_LABELS: Record<string, string> = {
  registration_fee: 'Registration Fee',
  summer_tuition: 'Summer Tuition',
  aftercare_tuition: 'Aftercare',
  fun_friday_tuition: 'Fun Friday',
  homeschool_dropin: 'Homeschool Drop-In',
  shadow_day_fee: 'Shadow Day',
  beach_bash_fee: 'Beach Bash',
  custom_tuition: 'Custom Tuition',
  one_time_payment: 'One-Time Payment',
  donation: 'Donation',
}

function formatUSD(cents: number) {
  return `$${(cents / 100).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`
}

function formatDate(iso: string) {
  return new Date(iso).toLocaleString('en-US', {
    month: 'short', day: 'numeric', year: 'numeric',
    hour: 'numeric', minute: '2-digit',
  })
}

const EMAIL_STATUS_LABEL = { sent: '✓ Sent', error: '✕ Error', missing: '⚠ Missing' } as const

const boxCls = 'rounded-[18px] bg-[var(--sf-cream)] px-4 py-3 ring-1 ring-[var(--sf-ink)]/[0.06]'

function DetailRow({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="flex min-w-0 items-center justify-between gap-4">
      <dt className="shrink-0 text-sm font-bold text-[var(--sf-soft)]">{label}</dt>
      <dd className="min-w-0 truncate text-right text-sm font-semibold text-[var(--sf-ink)]">{children}</dd>
    </div>
  )
}

interface TransactionSidebarProps {
  row: { tx: Transaction; email: EmailLog | null; emailStatus: 'sent' | 'error' | 'missing' } | null
  onClose: () => void
}

export function TransactionSidebar({ row, onClose }: TransactionSidebarProps) {
  const [sending, setSending] = useState(false)
  const [sendResult, setSendResult] = useState<'success' | 'error' | null>(null)
  const [sendError, setSendError] = useState<string | null>(null)
  const [emailThreadKey, setEmailThreadKey] = useState(0)
  const [showResendForm, setShowResendForm] = useState(false)
  const [resendEmail, setResendEmail] = useState('')
  const resendInputId = useId()
  const notify = useNotify()

  // Keep the last row on screen while the sheet slides out, and start each transaction with a clean
  // resend state (the sheet stays mounted between rows).
  const [shown, setShown] = useState(row)
  if (row && row !== shown) {
    if (row.tx.id !== shown?.tx.id) {
      setSendResult(null)
      setSendError(null)
      setShowResendForm(false)
      setResendEmail('')
    }
    setShown(row)
  }

  const tx = shown?.tx ?? null
  const emailStatus = shown?.emailStatus ?? 'missing'
  const emailLog = shown?.email ?? null

  const handleResend = async (overrideEmail?: string) => {
    if (!tx || sending) return
    setSending(true)
    setSendResult(null)
    setSendError(null)
    const who = tx.payer_name || tx.payer_email || 'this payment'
    const to = overrideEmail?.trim() || tx.payer_email || ''
    const toastOpts = {
      success: `Confirmation email sent · ${who}`,
      successMessage: to ? `Sent to ${to}` : undefined,
      error: `Couldn't send confirmation email · ${who}`,
      retry: () => void handleResend(overrideEmail),
    }
    try {
      const res = await fetch('/api/admin/resend-payment-email', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ transactionId: tx.id, ...(overrideEmail?.trim() ? { overrideEmail: overrideEmail.trim() } : {}) }),
      })
      const json = await res.json().catch(() => ({}))
      if (!res.ok) {
        const message = json.error ?? 'Something went wrong.'
        setSendResult('error')
        setSendError(message)
        notify({ success: false, error: message }, toastOpts)
      } else {
        setSendResult('success')
        setEmailThreadKey((k) => k + 1)
        notify({ success: true }, toastOpts)
      }
    } catch {
      setSendResult('error')
      setSendError('Network error. Please try again.')
      notify({ success: false, error: 'Network error. Please try again.' }, toastOpts)
    } finally {
      setSending(false)
    }
  }

  const canResend = tx && tx.payer_email && emailStatus !== 'sent'
  const title = tx ? (PAYMENT_TYPE_LABELS[tx.payment_type] ?? tx.payment_type) : 'Transaction'

  return (
    <AdminSheet
      isOpen={!!row}
      onClose={onClose}
      title={title}
      icon="💳"
      note={tx ? [tx.payer_name, formatUSD(tx.amount_cents)].filter(Boolean).join(' · ') : undefined}
    >
      {tx && (
        <>
          <SheetSection title="Payment Details">
            <dl className={`${boxCls} flex flex-col gap-2.5`}>
              <DetailRow label="Amount">
                <span className="text-base font-extrabold tabular-nums">{formatUSD(tx.amount_cents)}</span>
              </DetailRow>
              <DetailRow label="Date">{formatDate(tx.created_at)}</DetailRow>
              <DetailRow label="Type">{PAYMENT_TYPE_LABELS[tx.payment_type] ?? tx.payment_type}</DetailRow>
              {tx.payer_name && <DetailRow label="Payer">{tx.payer_name}</DetailRow>}
              {tx.payer_email && (
                <DetailRow label="Email">
                  <span className="font-mono text-[13px] text-[var(--sf-soft)]" title={tx.payer_email}>{tx.payer_email}</span>
                </DetailRow>
              )}
              <DetailRow label="Email status">
                <StatusPill tint={tintFor(EMAIL_SEND_TINT, emailStatus, 'butter')} size="xs">
                  {EMAIL_STATUS_LABEL[emailStatus]}
                </StatusPill>
              </DetailRow>
            </dl>
          </SheetSection>

          <SheetSection title="Confirmation Email">
            {canResend ? (
              <div className="flex flex-col gap-2.5">
                <p className="text-[13px] font-semibold leading-relaxed text-[var(--sf-soft)]">
                  Our system has no record of sending this — check the Zoho email history below before resending, in case it was already delivered.
                </p>
                <button
                  type="button"
                  onClick={() => handleResend()}
                  disabled={sending || sendResult === 'success'}
                  aria-busy={sending || undefined}
                  className={`${btnSageSm} w-full ${sendResult === 'success' ? '!bg-[var(--sf-mint)] !text-[var(--sf-sage-deep)] !opacity-100 !shadow-none' : ''}`}
                >
                  {sending ? <Spinner /> : null}
                  {sending ? 'Sending…' : sendResult === 'success' ? '✓ Email sent!' : 'Resend confirmation email'}
                </button>
                {sendResult === 'error' && sendError && (
                  <p role="alert" className="text-xs font-bold text-[var(--sf-coral-deep)]">{sendError}</p>
                )}
                {emailLog && (
                  <p className="text-xs font-semibold text-[var(--sf-soft)]">
                    Last attempt: {formatDate(emailLog.sent_at)} — {emailLog.status === 'error' ? (emailLog.error_message ?? 'Error') : emailLog.subject}
                  </p>
                )}
              </div>
            ) : emailStatus === 'sent' ? (
              <div className="flex flex-col gap-2.5">
                <div className="rounded-[18px] bg-[var(--sf-mint)]/50 px-4 py-3">
                  <p className="text-sm font-extrabold text-[var(--sf-sage-deep)]">
                    ✓ Confirmation email was sent
                  </p>
                  {emailLog && (
                    <p className="mt-1 text-xs font-semibold text-[var(--sf-soft)]">
                      {formatDate(emailLog.sent_at)} · {emailLog.subject}
                    </p>
                  )}
                  {emailLog?.to_address && (
                    <p className="mt-0.5 break-all text-xs font-semibold text-[var(--sf-soft)]">
                      Sent to: <span className="font-mono">{emailLog.to_address}</span>
                    </p>
                  )}
                </div>
                {!showResendForm ? (
                  <button
                    type="button"
                    onClick={() => { setShowResendForm(true); setResendEmail(tx.payer_email ?? ''); setSendResult(null); setSendError(null); }}
                    className={`${linkSoft} self-start`}
                  >
                    Resend to a different address
                  </button>
                ) : (
                  <div className="flex flex-col gap-2">
                    <label htmlFor={resendInputId} className="sr-only">Email address</label>
                    <input
                      id={resendInputId}
                      type="email"
                      value={resendEmail}
                      onChange={(e) => setResendEmail(e.target.value)}
                      placeholder="Email address"
                      autoComplete="off"
                      className={inputCls}
                    />
                    <div className="flex gap-2">
                      <button
                        type="button"
                        onClick={() => handleResend(resendEmail)}
                        disabled={sending || !resendEmail.trim() || sendResult === 'success'}
                        aria-busy={sending || undefined}
                        className={`${btnSageSm} flex-1 ${sendResult === 'success' ? '!bg-[var(--sf-mint)] !text-[var(--sf-sage-deep)] !opacity-100 !shadow-none' : ''}`}
                      >
                        {sending ? <Spinner /> : null}
                        {sending ? 'Sending…' : sendResult === 'success' ? '✓ Sent!' : 'Send'}
                      </button>
                      <button
                        type="button"
                        onClick={() => { setShowResendForm(false); setSendResult(null); setSendError(null); }}
                        className={btnGhostSm}
                      >
                        Cancel
                      </button>
                    </div>
                    {sendResult === 'error' && sendError && (
                      <p role="alert" className="text-xs font-bold text-[var(--sf-coral-deep)]">{sendError}</p>
                    )}
                  </div>
                )}
              </div>
            ) : (
              <p className={`${boxCls} text-sm font-semibold text-[var(--sf-soft)]`}>No email address on file — cannot resend.</p>
            )}
          </SheetSection>

          {tx.payer_email && (
            <SheetSection title="Zoho Email History">
              <EmailThread key={emailThreadKey} emailAddress={tx.payer_email} />
            </SheetSection>
          )}

          <SheetSection title="Stripe Session">
            <p className={`${boxCls} break-all font-mono text-xs text-[var(--sf-soft)]`}>
              {tx.stripe_session_id}
            </p>
          </SheetSection>

          <SheetSection title="Stripe Metadata">
            <pre className={`${boxCls} max-h-[280px] overflow-auto whitespace-pre-wrap break-all font-mono text-xs leading-relaxed text-[var(--sf-soft)]`}>
              {JSON.stringify(tx.metadata, null, 2)}
            </pre>
          </SheetSection>
        </>
      )}
    </AdminSheet>
  )
}
