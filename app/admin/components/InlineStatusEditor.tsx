'use client'

import { useState, useTransition } from 'react'
import { ChevronDown } from 'lucide-react'
import { LeadStatus, allLeadStatuses, leadStatusLabels } from '../../types/lead-status'
import { updateWaitlistStatus, updateContactStatus } from '../../actions/updateLeadStatus'
import { useToast } from '@/app/_garden/toast'
import { Spinner } from '@/app/parent/_garden/ui'
import { ChoiceMenu } from '../_garden/menu'
import { LEAD_STATUS_TINT, TINT_PILL } from '../_garden/status'

interface InlineStatusEditorProps {
  status: LeadStatus
  leadId: string
  leadType: 'waitlist' | 'contact'
  onStatusChange: (leadId: string, newStatus: LeadStatus) => void
  /** Used in the toast ("Status updated · Jane Doe") and the trigger's accessible name. */
  leadName?: string
  /** `lg` = the big version used inside the lead sheet. */
  size?: 'sm' | 'lg'
}

const OPTIONS = allLeadStatuses.map((s) => ({ value: s, label: leadStatusLabels[s], tint: LEAD_STATUS_TINT[s] }))

export function InlineStatusEditor({
  status,
  leadId,
  leadType,
  onStatusChange,
  leadName,
  size = 'sm',
}: InlineStatusEditorProps) {
  // Optimistic value while saving; otherwise the prop is the source of truth (stays in sync with the sheet).
  const [pending, setPending] = useState<LeadStatus | null>(null)
  const [isPending, startTransition] = useTransition()
  const [error, setError] = useState<string | null>(null)
  const toast = useToast()
  const shown = pending ?? status

  const handleStatusSelect = (newStatus: LeadStatus) => {
    if (newStatus === shown) return
    setError(null)
    setPending(newStatus)

    startTransition(async () => {
      const updateAction = leadType === 'waitlist' ? updateWaitlistStatus : updateContactStatus
      const result = await updateAction(leadId, newStatus)

      if (result.success) {
        onStatusChange(leadId, newStatus)
        setPending(null)
        toast.show({
          tone: 'success',
          title: `Status updated${leadName ? ` · ${leadName}` : ''}`,
          message: leadStatusLabels[newStatus],
        })
      } else {
        setPending(null)
        setError(result.error || 'Failed to update status')
        setTimeout(() => setError(null), 3000)
        toast.show({
          tone: 'error',
          title: "Couldn't update the status",
          message: result.error || 'Please try again.',
          action: { label: 'Try again', onClick: () => handleStatusSelect(newStatus) },
        })
      }
    })
  }

  const tint = LEAD_STATUS_TINT[shown]

  return (
    <div className="min-w-0">
      <ChoiceMenu
        title="Status"
        label={`Status${leadName ? ` for ${leadName}` : ''}: ${leadStatusLabels[shown]}. Change status`}
        value={shown}
        options={OPTIONS}
        onSelect={handleStatusSelect}
        disabled={isPending}
        triggerClassName={`inline-flex max-w-full items-center gap-1.5 rounded-full font-extrabold transition hover:brightness-95 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-[var(--sf-sky)] disabled:opacity-70 cursor-pointer ${
          size === 'lg' ? 'min-h-11 px-4 text-sm' : 'min-h-8 px-2.5 text-xs'
        } ${TINT_PILL[tint]}`}
        trigger={
          <>
            <span className="truncate">{leadStatusLabels[shown]}</span>
            {isPending ? <Spinner className="h-3 w-3" /> : <ChevronDown className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />}
          </>
        }
      />
      {error ? (
        <p role="alert" className="mt-1 text-xs font-bold text-[var(--sf-coral-deep)]">
          {error}
        </p>
      ) : null}
    </div>
  )
}
