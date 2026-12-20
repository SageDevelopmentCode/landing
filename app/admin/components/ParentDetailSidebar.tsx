'use client'

import { useState } from 'react'
import AdminSheet, { AdminConfirm } from '../_garden/AdminSheet'
import { SendButton, SheetField, SheetSection } from '../_garden/sheetParts'
import { PersonAvatar } from '../_garden/avatar'
import { APPLICATION_STATUS_TINT, StatusPill, tintFor } from '../_garden/status'
import { useNotify } from '../_garden/feedback'
import { SkeletonList } from '@/app/parent/_garden/states'
import { btnGhostSm } from '@/app/parent/_garden/ui'
import { EmailThread } from './EmailThread'
import { deleteParent } from '../../actions/deleteParent'
import { sendFullSummerThankYouEmail } from '../../actions/sendFullSummerThankYouEmail'

const PROGRAM_LABELS: Record<string, string> = {
  summer_26: 'Summer 2026',
  school_year_26_27: 'School Year 2026-2027',
  both: 'Both',
  homeschool_drop_in: 'Homeschool Drop-In',
}

function formatProgram(value: string | null): string {
  if (!value) return '—'
  return PROGRAM_LABELS[value] ?? value
}

type Parent = {
  id: string
  email: string | null
  full_name: string | null
  g1_cell_phone: string | null
  g1_work_phone: string | null
  g1_preferred_contact: boolean | null
  g1_lives_with_child: boolean | null
  g1_has_custody: boolean | null
  g2_full_name: string | null
  g2_relationship: string | null
  g2_email: string | null
  g2_cell_phone: string | null
  g2_work_phone: string | null
  [key: string]: unknown
}

type ParentDetail = {
  children: {
    id: string
    child_legal_name: string | null
    dob_month: string | null
    dob_day: string | null
    dob_year: string | null
  }[]
  applications: {
    id: string
    child_legal_name: string | null
    program: string | null
    drop_in_program: string | null
    status: string
    approved: boolean
    approved_at: string | null
    updated_at: string | null
  }[]
}

interface ParentDetailSidebarProps {
  parent: Parent | null
  detail: ParentDetail | null
  loading: boolean
  onClose: () => void
  onParentDeleted?: (parentId: string) => void
}


function LoadingSkeleton() {
  return <SkeletonList rows={3} rowClassName="h-32" label="Loading parent…" />
}

export function ParentDetailSidebar({ parent, detail, loading, onClose, onParentDeleted }: ParentDetailSidebarProps) {
  const hasGuardian2 = !!(
    parent?.g2_full_name ||
    parent?.g2_relationship ||
    parent?.g2_email ||
    parent?.g2_cell_phone ||
    parent?.g2_work_phone
  )

  const [showDeleteConfirm, setShowDeleteConfirm] = useState(false)
  const [isDeleting, setIsDeleting] = useState(false)
  const [deleteError, setDeleteError] = useState<string | null>(null)

  const [summerThankYouSending, setSummerThankYouSending] = useState(false)
  const [summerThankYouSent, setSummerThankYouSent] = useState(false)
  const [summerThankYouError, setSummerThankYouError] = useState<string | null>(null)
  const notify = useNotify()
  const who = parent?.full_name ?? 'this parent'

  const handleSendSummerThankYou = async () => {
    if (summerThankYouSending || !parent?.email) return
    setSummerThankYouSending(true)
    setSummerThankYouError(null)
    const result = await sendFullSummerThankYouEmail({
      g1FullName: parent.full_name ?? '',
      childLegalName: detail?.children[0]?.child_legal_name ?? '',
      email: parent.email,
    })
    setSummerThankYouSending(false)
    notify(result, {
      success: `Summer Enrollment Thank You sent · ${who}`,
      successMessage: parent.email,
      error: `Couldn't send · ${who}`,
      retry: () => void handleSendSummerThankYou(),
    })
    if (result.success) {
      setSummerThankYouSent(true)
      setTimeout(() => setSummerThankYouSent(false), 3000)
    } else {
      setSummerThankYouError(result.error ?? 'Failed to send')
    }
  }

  const handleDelete = async () => {
    if (!parent || isDeleting) return
    setIsDeleting(true)
    setDeleteError(null)

    const result = await deleteParent(parent.id)

    setIsDeleting(false)
    notify(result, {
      success: `Deleted · ${who}`,
      error: `Couldn't delete · ${who}`,
      retry: () => void handleDelete(),
    })

    if (result.success) {
      setShowDeleteConfirm(false)
      if (onParentDeleted) onParentDeleted(parent.id)
      onClose()
    } else {
      setDeleteError(result.error ?? 'Failed to delete parent')
    }
  }

  const footer = (
    <button
      type="button"
      onClick={() => { setDeleteError(null); setShowDeleteConfirm(true) }}
      className={`${btnGhostSm} !text-[var(--sf-coral-deep)]`}
    >
      Delete Parent
    </button>
  )

  return (
    <>
      <AdminConfirm
        open={showDeleteConfirm}
        onClose={() => setShowDeleteConfirm(false)}
        onConfirm={() => void handleDelete()}
        title="Delete this parent?"
        body={
          <>
            This parent will be hidden from the admin panel. The record is preserved and can be recovered from the database if needed.
            {deleteError && (
              <span role="alert" className="mt-3 block text-sm font-bold text-[var(--sf-coral-deep)]">{deleteError}</span>
            )}
          </>
        }
        confirmLabel="Confirm Delete"
        busyLabel="Deleting..."
        busy={isDeleting}
      />
      <AdminSheet
        isOpen={!!parent}
        onClose={onClose}
        title={parent?.full_name ?? 'Parent'}
        icon="👪"
        note={parent?.email ?? undefined}
        footer={footer}
      >
        {loading ? (
          <LoadingSkeleton />
        ) : (
          <div>
            <SheetSection title="Guardian 1">
              <SheetField label="Cell Phone" value={parent?.g1_cell_phone} />
              <SheetField label="Work Phone" value={parent?.g1_work_phone} />
              <SheetField label="Preferred Contact" value={parent?.g1_preferred_contact} />
              <SheetField label="Lives with Child" value={parent?.g1_lives_with_child} />
              <SheetField label="Has Custody" value={parent?.g1_has_custody} />
            </SheetSection>

            {hasGuardian2 && (
              <SheetSection title="Guardian 2">
                <SheetField label="Full Name" value={parent?.g2_full_name} />
                <SheetField label="Relationship" value={parent?.g2_relationship} />
                <SheetField label="Email" value={parent?.g2_email} />
                <SheetField label="Cell Phone" value={parent?.g2_cell_phone} />
                <SheetField label="Work Phone" value={parent?.g2_work_phone} />
              </SheetSection>
            )}

            <SheetSection title="Children">
              {!detail || detail.children.length === 0 ? (
                <p className="text-sm font-semibold italic text-[var(--sf-soft)]">No children found</p>
              ) : (
                <ul className="flex flex-col gap-2">
                  {detail.children.map((child) => (
                    <li key={child.id} className="flex items-center gap-3 rounded-[18px] bg-[var(--sf-cream)] px-3.5 py-2.5">
                      <PersonAvatar id={child.id} name={child.child_legal_name} />
                      <span className="min-w-0 flex-1">
                        <span className="block truncate text-sm font-extrabold">{child.child_legal_name ?? '—'}</span>
                        <span className="block text-xs font-semibold text-[var(--sf-soft)]">
                          DOB:{' '}
                          {child.dob_month && child.dob_day && child.dob_year
                            ? `${child.dob_month}/${child.dob_day}/${child.dob_year}`
                            : '—'}
                        </span>
                      </span>
                    </li>
                  ))}
                </ul>
              )}
            </SheetSection>

            <SheetSection title="Applications">
              {!detail || detail.applications.length === 0 ? (
                <p className="text-sm font-semibold italic text-[var(--sf-soft)]">No applications found</p>
              ) : (
                <ul className="flex flex-col gap-2">
                  {detail.applications.map((app) => {
                    const dateLabel = app.approved
                      ? app.approved_at
                        ? `Approved on ${new Date(app.approved_at).toLocaleDateString()}`
                        : 'Approved'
                      : app.updated_at
                      ? `Last updated ${new Date(app.updated_at).toLocaleDateString()}`
                      : null

                    return (
                      <li key={app.id} className="flex flex-col gap-1.5 rounded-[18px] bg-[var(--sf-cream)] px-3.5 py-3">
                        <span className="text-sm font-extrabold">{app.child_legal_name ?? '—'}</span>
                        <span className="text-xs font-semibold text-[var(--sf-soft)]">{formatProgram(app.program)}</span>
                        {app.program === 'homeschool_drop_in' && app.drop_in_program && (
                          <span className="text-xs font-semibold text-[var(--sf-soft)]">Drop-In: {formatProgram(app.drop_in_program)}</span>
                        )}
                        <span className="flex flex-wrap items-center gap-1.5">
                          <StatusPill tint={tintFor(APPLICATION_STATUS_TINT, app.status)} size="xs" dot>{app.status}</StatusPill>
                          {app.approved ? (
                            <StatusPill tint="mint" size="xs">Approved</StatusPill>
                          ) : (
                            <StatusPill tint="butter" size="xs">Pending</StatusPill>
                          )}
                        </span>
                        {dateLabel && <span className="text-xs font-semibold text-[var(--sf-soft)]">{dateLabel}</span>}
                      </li>
                    )
                  })}
                </ul>
              )}
            </SheetSection>

            {parent?.email && (
              <SheetSection title="Outreach">
                <SendButton
                  label="Send Summer Enrollment Thank You"
                  sending={summerThankYouSending}
                  sent={summerThankYouSent}
                  error={summerThankYouError}
                  onClick={handleSendSummerThankYou}
                />
              </SheetSection>
            )}

            {parent?.email && (
              <SheetSection title="Email History">
                <EmailThread emailAddress={parent.email} />
              </SheetSection>
            )}
          </div>
        )}
      </AdminSheet>
    </>
  )
}
