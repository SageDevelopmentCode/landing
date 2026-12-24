'use client'

import { useEffect, useState } from 'react'
import { ChevronRight, ExternalLink } from 'lucide-react'
import AdminSheet, { AdminConfirm } from '../_garden/AdminSheet'
import { SheetField, SheetSection } from '../_garden/sheetParts'
import { StatusPill, TRANSACTION_STATUS_TINT, tintFor } from '../_garden/status'
import { PersonAvatar } from '../_garden/avatar'
import { useNotify } from '../_garden/feedback'
import { Spinner, btnGhostSm, linkSoft } from '@/app/parent/_garden/ui'
import { getTransactionRelatedRecords } from '@/app/actions/getTransactionRelatedRecords'
import { deleteTransaction } from '@/app/actions/deleteTransaction'
import { toggleTransactionExclusion } from '@/app/actions/toggleTransactionExclusion'
import { getParentDetail } from '@/app/actions/getParentDetail'
import { getStudentDetail } from '@/app/actions/getStudentDetail'
import { ApplicationDetailSidebar } from './ApplicationDetailSidebar'
import { ParentDetailSidebar } from './ParentDetailSidebar'
import { StudentDetailSidebar } from './StudentDetailSidebar'

type StripeTransaction = {
  id: string
  stripe_session_id: string | null
  stripe_payment_intent_id: string | null
  payment_type: string
  status: string
  amount_cents: number
  intended_amount_cents: number | null
  currency: string
  cover_fees: boolean | null
  payer_name: string | null
  payer_email: string | null
  description: string | null
  student_id: string | null
  application_id: string | null
  parent_id: string | null
  metadata: Record<string, unknown> | null
  created_at: string
  updated_at: string | null
  is_deleted: boolean
  exclude_from_revenue: boolean
}

type StudentRecord = {
  id: string
  child_legal_name: string | null
  dob_month: string | null
  dob_day: string | null
  dob_year: string | null
}

type ApplicationRecord = {
  id: string
  child_legal_name: string | null
  g1_full_name: string | null
  g1_email: string | null
  program: string | null
  drop_in_program: string | null
  status: string
}

type UserRecord = {
  id: string
  full_name: string | null
  email: string | null
}

// Types matching the shapes expected by the nested sidebars
type FullApplication = {
  id: string
  user_id: string
  child_legal_name: string | null
  preferred_name: string | null
  dob_month: string | null
  dob_day: string | null
  dob_year: string | null
  child_age: number | null
  child_grade: string | null
  program: string | null
  drop_in_program: string | null
  address_street: string | null
  address_city: string | null
  address_state: string | null
  address_zip: string | null
  is_homeschooled: string | null
  homeschool_explanation: string | null
  previous_schools: string | null
  previous_schools_list: string | null
  special_interests: string | null
  has_allergies: boolean | null
  allergies_description: string | null
  has_medical_conditions: boolean | null
  medical_conditions_description: string | null
  has_emergency_medications: boolean | null
  emergency_medications_description: string | null
  activities_to_avoid: string | null
  dysregulation_response: string | null
  regulation_strategies: string | null
  needs_aide: boolean | null
  needs_aide_description: string | null
  history_flags: string | null
  history_explanation: string | null
  has_custody_orders: boolean | null
  custody_orders_description: string | null
  learning_style: string | null
  strengths_interests: string | null
  current_challenges: string | null
  g1_full_name: string | null
  g1_relationship: string | null
  g1_cell_phone: string | null
  g1_work_phone: string | null
  g1_email: string | null
  g1_has_custody: boolean | null
  g1_lives_with_child: boolean | null
  g1_preferred_contact: boolean | null
  g2_full_name: string | null
  g2_relationship: string | null
  g2_cell_phone: string | null
  g2_work_phone: string | null
  g2_email: string | null
  g2_has_custody: boolean | null
  g2_lives_with_child: boolean | null
  g2_preferred_contact: boolean | null
  student_id: string | null
  admin_notes: string | null
  status: string
  approved: boolean
  approved_at: string | null
  denied: boolean
  denied_at: string | null
  denied_reason: string | null
  is_active: boolean | null
  created_at: string | null
  admin_tags: string[] | null
  [key: string]: unknown
}

type FullParent = {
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

type FullStudent = {
  id: string
  parent_id: string
  child_legal_name: string | null
  dob_month: string | null
  dob_day: string | null
  dob_year: string | null
  special_interests: string | null
  has_medical_conditions: string | null
  medical_conditions_description: string | null
  has_allergies: string | null
  allergies_description: string | null
  has_emergency_medications: string | null
  emergency_medications_description: string | null
  history_flags: string | null
  history_explanation: string | null
  needs_aide: string | null
  needs_aide_description: string | null
  learning_style: string | null
  strengths_interests: string | null
  current_challenges: string | null
  dysregulation_response: string | null
  regulation_strategies: string | null
  activities_to_avoid: string | null
  child_grade: string | null
  parent_name?: string | null
}

const PROGRAM_LABELS: Record<string, string> = {
  summer_26: 'Summer 2026',
  school_year_26_27: 'School Year 2026–2027',
  both: 'Both',
  homeschool_drop_in: 'Homeschool Drop-In',
}

function formatProgram(value: string | null): string {
  if (!value) return '—'
  return PROGRAM_LABELS[value] ?? value
}

export function formatPaymentType(type: string): string {
  const labels: Record<string, string> = {
    registration_fee: 'Registration Fee',
    donation: 'Donation',
    tuition: 'Tuition',
    deposit: 'Deposit',
  }
  return labels[type] ?? type.replace(/_/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase())
}

export function stripeUrl(tx: { stripe_payment_intent_id: string | null; stripe_session_id: string | null }): string | null {
  const isTest = process.env.NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY?.startsWith('pk_test_')
  const base = `https://dashboard.stripe.com${isTest ? '/test' : ''}`
  if (tx.stripe_payment_intent_id) return `${base}/payments/${tx.stripe_payment_intent_id}`
  if (tx.stripe_session_id) return `${base}/checkout/sessions/${tx.stripe_session_id}`
  return null
}

export function formatCents(cents: number | null, currency = 'USD'): string {
  if (cents == null) return '—'
  return new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency: currency.toUpperCase(),
    minimumFractionDigits: 2,
  }).format(cents / 100)
}

interface TransactionDetailSidebarProps {
  transaction: StripeTransaction | null
  onClose: () => void
  onDeleted?: (id: string) => void
  onExclusionToggled?: (id: string, excluded: boolean) => void
}

export function TransactionDetailSidebar({ transaction, onClose, onDeleted, onExclusionToggled }: TransactionDetailSidebarProps) {
  const [studentRecord, setStudentRecord] = useState<StudentRecord | null>(null)
  const [multiStudentRecords, setMultiStudentRecords] = useState<StudentRecord[] | null>(null)
  const [applicationRecord, setApplicationRecord] = useState<ApplicationRecord | null>(null)
  const [userRecord, setUserRecord] = useState<UserRecord | null>(null)

  // Nested sidebar state
  const [openApplication, setOpenApplication] = useState<FullApplication | null>(null)
  const [applicationLoading, setApplicationLoading] = useState(false)

  const [openParent, setOpenParent] = useState<FullParent | null>(null)
  const [openParentDetail, setOpenParentDetail] = useState<ParentDetail | null>(null)
  const [parentDetailLoading, setParentDetailLoading] = useState(false)

  const [openStudent, setOpenStudent] = useState<FullStudent | null>(null)
  const [studentDetailLoading, setStudentDetailLoading] = useState(false)

  const [showTransactionSidebar, setShowTransactionSidebar] = useState(true)

  const [showDeleteConfirm, setShowDeleteConfirm] = useState(false)
  const [isDeleting, setIsDeleting] = useState(false)
  const [deleteError, setDeleteError] = useState<string | null>(null)

  const [isExcluded, setIsExcluded] = useState(false)
  const [isTogglingExclusion, setIsTogglingExclusion] = useState(false)

  const notify = useNotify()
  const who = transaction
    ? transaction.payer_name ?? transaction.payer_email ?? formatPaymentType(transaction.payment_type)
    : 'transaction'

  const handleDelete = async () => {
    if (!transaction || isDeleting) return
    setIsDeleting(true)
    setDeleteError(null)
    const result = await deleteTransaction(transaction.id)
    setIsDeleting(false)
    notify(result, {
      success: `Transaction deleted · ${who}`,
      successMessage: `${formatPaymentType(transaction.payment_type)} · ${formatCents(transaction.amount_cents, transaction.currency)}`,
      error: `Couldn't delete transaction · ${who}`,
      retry: () => void handleDelete(),
    })
    if (result.success) {
      setShowDeleteConfirm(false)
      onDeleted?.(transaction.id)
      onClose()
    } else {
      setDeleteError(result.error ?? 'Failed to delete transaction')
    }
  }

  const handleToggleExclusion = async () => {
    if (!transaction || isTogglingExclusion) return
    setIsTogglingExclusion(true)
    const newExcluded = !isExcluded
    const result = await toggleTransactionExclusion(transaction.id, newExcluded)
    setIsTogglingExclusion(false)
    notify(result, {
      success: `${newExcluded ? 'Excluded from revenue' : 'Included in revenue'} · ${who}`,
      error: `Couldn't ${newExcluded ? 'exclude' : 'include'} in revenue · ${who}`,
      retry: () => void handleToggleExclusion(),
    })
    if (result.success) {
      setIsExcluded(newExcluded)
      onExclusionToggled?.(transaction.id, newExcluded)
    }
  }

  useEffect(() => {
    setStudentRecord(null)
    setMultiStudentRecords(null)
    setApplicationRecord(null)
    setUserRecord(null)
    setOpenApplication(null)
    setOpenParent(null)
    setOpenParentDetail(null)
    setOpenStudent(null)
    setShowTransactionSidebar(true)
    setShowDeleteConfirm(false)
    setIsDeleting(false)
    setDeleteError(null)
    setIsExcluded(transaction?.exclude_from_revenue ?? false)
    setIsTogglingExclusion(false)

    if (!transaction?.id) return
    if (transaction.payment_type === 'donation') return

    const load = async () => {
      const effectiveStudentId =
        transaction.student_id ?? (transaction.metadata?.student_id as string | null) ?? null
      const effectiveApplicationId =
        transaction.application_id ?? (transaction.metadata?.application_id as string | null) ?? null
      const effectiveParentId =
        transaction.parent_id ?? (transaction.metadata?.parent_id as string | null) ?? null
      const applicationIdsStr = transaction.metadata?.application_ids as string | undefined
      const effectiveApplicationIds = applicationIdsStr
        ? applicationIdsStr.split(',').map(s => s.trim()).filter(Boolean)
        : undefined

      const result = await getTransactionRelatedRecords({
        studentId: effectiveStudentId,
        applicationId: effectiveApplicationId,
        applicationIds: effectiveApplicationIds,
        parentId: effectiveParentId,
      })

      if (result.student) setStudentRecord(result.student as StudentRecord)
      if (result.multiStudents) setMultiStudentRecords(result.multiStudents as StudentRecord[])
      if (result.application) setApplicationRecord(result.application as ApplicationRecord)
      if (result.parent) setUserRecord(result.parent as UserRecord)
    }

    load()
  }, [transaction?.id])

  const handleOpenApplication = async () => {
    if (!applicationRecord || applicationLoading) return
    setApplicationLoading(true)
    const { createBrowserClient } = await import('@supabase/ssr')
    const supabase = createBrowserClient(
      process.env.NEXT_PUBLIC_SUPABASE_URL!,
      process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!
    )
    const { data } = await supabase
      .schema('parent_app')
      .from('applications')
      .select('*')
      .eq('id', applicationRecord.id)
      .single()
    setApplicationLoading(false)
    if (data) {
      setOpenApplication(data as FullApplication)
      setShowTransactionSidebar(false)
    }
  }

  const handleOpenParent = async () => {
    if (!userRecord || parentDetailLoading) return
    setParentDetailLoading(true)
    const result = await getParentDetail(userRecord.id)
    setParentDetailLoading(false)
    if (result.parent) {
      setOpenParent(result.parent as FullParent)
      setOpenParentDetail({
        children: result.children as ParentDetail['children'],
        applications: result.applications as ParentDetail['applications'],
      })
      setShowTransactionSidebar(false)
    }
  }

  const handleOpenStudent = async () => {
    if (!studentRecord || studentDetailLoading) return
    setStudentDetailLoading(true)
    const data = await getStudentDetail(studentRecord.id)
    setStudentDetailLoading(false)
    if (data) {
      setOpenStudent(data as FullStudent)
      setShowTransactionSidebar(false)
    }
  }

  const title = transaction
    ? transaction.payer_name ?? transaction.payer_email ?? formatPaymentType(transaction.payment_type)
    : ''

  const metadataIsEmpty =
    !transaction?.metadata ||
    Object.keys(transaction.metadata).length === 0

  const footer = (
    <div className="flex flex-wrap items-center gap-2.5">
      <button
        type="button"
        onClick={handleToggleExclusion}
        disabled={isTogglingExclusion}
        aria-busy={isTogglingExclusion || undefined}
        aria-pressed={isExcluded}
        className={`${btnGhostSm} ${isExcluded ? '!text-[var(--sf-sage-deep)]' : '!text-[#a2552e]'}`}
      >
        {isTogglingExclusion ? <Spinner /> : null}
        {isTogglingExclusion ? '...' : isExcluded ? 'Include in Revenue' : 'Exclude from Revenue'}
      </button>
      <button
        type="button"
        onClick={() => { setDeleteError(null); setShowDeleteConfirm(true) }}
        className={`${btnGhostSm} !text-[var(--sf-coral-deep)]`}
      >
        Delete Transaction
      </button>
    </div>
  )

  const openStudentById = async (id: string) => {
    setStudentDetailLoading(true)
    const data = await getStudentDetail(id)
    setStudentDetailLoading(false)
    if (data) { setOpenStudent(data as FullStudent); setShowTransactionSidebar(false) }
  }

  const dobLine = (r: StudentRecord) =>
    r.dob_month && r.dob_day && r.dob_year ? `DOB: ${r.dob_month}/${r.dob_day}/${r.dob_year}` : 'No DOB'

  return (
    <>
      <AdminConfirm
        open={showDeleteConfirm}
        onClose={() => setShowDeleteConfirm(false)}
        onConfirm={() => void handleDelete()}
        title="Delete this transaction?"
        body={
          <>
            This transaction will be hidden from the admin panel. The record is preserved and can be recovered from the database if needed.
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
        isOpen={!!transaction && showTransactionSidebar}
        onClose={onClose}
        title={title}
        icon="💳"
        note={
          transaction
            ? `${formatPaymentType(transaction.payment_type)} · ${formatCents(transaction.amount_cents, transaction.currency)}`
            : undefined
        }
        footer={footer}
      >
        {transaction && (
          <div>
            {isExcluded && (
              <p className="mb-4 rounded-[18px] bg-[var(--sf-peach)]/60 px-4 py-3 text-sm font-bold text-[#a2552e]">
                Excluded from revenue
              </p>
            )}
            <SheetSection title="Payment">
              <SheetField label="Type" value={formatPaymentType(transaction.payment_type)} />
              <div className="flex min-w-0 flex-col gap-1">
                <span className="text-xs font-bold text-[var(--sf-soft)]">Status</span>
                <span>
                  <StatusPill tint={tintFor(TRANSACTION_STATUS_TINT, transaction.status, 'butter')} size="xs">
                    {transaction.status}
                  </StatusPill>
                </span>
              </div>
              {transaction.cover_fees ? (
                <dl className="flex flex-col gap-1.5 rounded-[18px] bg-[var(--sf-cream)] px-4 py-3 text-sm">
                  <div className="flex justify-between gap-3">
                    <dt className="font-bold text-[var(--sf-soft)]">Base</dt>
                    <dd className="font-semibold tabular-nums">{formatCents(transaction.intended_amount_cents, transaction.currency)}</dd>
                  </div>
                  <div className="flex justify-between gap-3">
                    <dt className="font-bold text-[var(--sf-soft)]">Processing fee</dt>
                    <dd className="font-semibold tabular-nums">{formatCents(transaction.amount_cents - (transaction.intended_amount_cents ?? 0), transaction.currency)}</dd>
                  </div>
                  <div className="flex justify-between gap-3 border-t border-[var(--sf-ink)]/10 pt-1.5">
                    <dt className="font-extrabold">Total</dt>
                    <dd className="font-extrabold tabular-nums">{formatCents(transaction.amount_cents, transaction.currency)}</dd>
                  </div>
                </dl>
              ) : (
                <SheetField label="Amount" value={formatCents(transaction.amount_cents, transaction.currency)} />
              )}
              <SheetField label="Currency" value={transaction.currency.toUpperCase()} />
              <SheetField label="Description" value={transaction.description} />
              <SheetField label="Deleted" value={transaction.is_deleted ? 'Yes' : 'No'} />
            </SheetSection>

            <SheetSection title="Payer">
              {(transaction.payer_name ?? userRecord?.full_name) && (
                <SheetField label="Name" value={transaction.payer_name ?? userRecord?.full_name ?? null} />
              )}
              <SheetField label="Email" value={transaction.payer_email ?? userRecord?.email ?? null} />
            </SheetSection>

            <SheetSection title="References">
              <SheetField label="Session ID" value={transaction.stripe_session_id} />
              <SheetField label="Payment Intent ID" value={transaction.stripe_payment_intent_id} />
              {stripeUrl(transaction) && (
                <a
                  href={stripeUrl(transaction)!}
                  target="_blank"
                  rel="noopener noreferrer"
                  className={`${linkSoft} inline-flex items-center gap-1.5 self-start`}
                >
                  View in Stripe Dashboard
                  <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
                  <span className="sr-only">(opens in a new tab)</span>
                </a>
              )}
            </SheetSection>

            {studentRecord && (
              <SheetSection title="Student">
                <RecordLink
                  id={studentRecord.id}
                  name={studentRecord.child_legal_name ?? '—'}
                  sub={dobLine(studentRecord)}
                  tint="bg-[var(--sf-mint)]/45"
                  loading={studentDetailLoading}
                  onClick={handleOpenStudent}
                />
              </SheetSection>
            )}
            {!studentRecord && multiStudentRecords && multiStudentRecords.length > 0 && (
              <SheetSection title="Students">
                {multiStudentRecords.map((s) => (
                  <RecordLink
                    key={s.id}
                    id={s.id}
                    name={s.child_legal_name ?? '—'}
                    sub={dobLine(s)}
                    tint="bg-[var(--sf-mint)]/45"
                    loading={studentDetailLoading}
                    onClick={() => void openStudentById(s.id)}
                  />
                ))}
              </SheetSection>
            )}

            {applicationRecord && (
              <SheetSection title="Application">
                <RecordLink
                  name={applicationRecord.child_legal_name ?? '—'}
                  sub={`${formatProgram(applicationRecord.program)}${applicationRecord.program === 'homeschool_drop_in' && applicationRecord.drop_in_program ? ` · Drop-In: ${formatProgram(applicationRecord.drop_in_program)}` : ''} · ${applicationRecord.status}`}
                  tint="bg-[var(--sf-sky)]/45"
                  loading={applicationLoading}
                  onClick={handleOpenApplication}
                />
              </SheetSection>
            )}

            {userRecord && (
              <SheetSection title="Parent">
                <RecordLink
                  id={userRecord.id}
                  name={userRecord.full_name ?? '—'}
                  sub={userRecord.email ?? '—'}
                  tint="bg-[var(--sf-butter)]/45"
                  loading={parentDetailLoading}
                  onClick={handleOpenParent}
                />
              </SheetSection>
            )}

            <SheetSection title="Metadata">
              {metadataIsEmpty ? (
                <span className="text-sm font-semibold text-[var(--sf-soft)]">No metadata</span>
              ) : (
                <pre className="max-h-[320px] overflow-auto whitespace-pre-wrap break-all rounded-[18px] bg-[var(--sf-cream)] p-3 font-mono text-xs leading-relaxed text-[var(--sf-soft)]">
                  {JSON.stringify(transaction.metadata, null, 2)}
                </pre>
              )}
            </SheetSection>
          </div>
        )}
      </AdminSheet>

      {openApplication && (
        <ApplicationDetailSidebar
          application={openApplication}
          onClose={() => { setOpenApplication(null); setShowTransactionSidebar(true) }}
          onApproved={() => {}}
          onDenied={() => {}}
          onDeactivated={() => {}}
          onEnrolled={() => {}}
          onHomeschoolPricingChanged={(_, useUpdated) =>
            setOpenApplication((prev) => prev && { ...prev, use_updated_homeschool_pricing: useUpdated })
          }
          onTuitionPricingChanged={(_, useUpdated) =>
            setOpenApplication((prev) => prev && { ...prev, use_updated_tuition_pricing: useUpdated })
          }
          onItemClick={() => {}}
        />
      )}

      {(openParent || parentDetailLoading) && (
        <ParentDetailSidebar
          parent={openParent}
          detail={openParentDetail}
          loading={parentDetailLoading}
          onClose={() => { setOpenParent(null); setOpenParentDetail(null); setShowTransactionSidebar(true) }}
        />
      )}

      {(openStudent || studentDetailLoading) && (
        <StudentDetailSidebar
          key={`student-${openStudent?.id ?? 'none'}`}
          student={openStudent}
          loading={studentDetailLoading}
          onClose={() => { setOpenStudent(null); setShowTransactionSidebar(true) }}
        />
      )}
    </>
  )
}

/** A related record (student, application, parent) that opens its own drawer. */
function RecordLink({
  id,
  name,
  sub,
  tint,
  loading,
  onClick,
}: {
  id?: string
  name: string
  sub: string
  tint: string
  loading: boolean
  onClick: () => void
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={loading}
      aria-busy={loading || undefined}
      className={`flex w-full items-center gap-3 rounded-[18px] px-4 py-3 text-left transition hover:-translate-y-0.5 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-[var(--sf-sky)] disabled:opacity-60 cursor-pointer ${tint}`}
    >
      {id ? <PersonAvatar id={id} name={name} /> : null}
      <span className="min-w-0 flex-1">
        <span className="block truncate font-extrabold text-[var(--sf-ink)]">{name}</span>
        <span className="block truncate text-xs font-semibold text-[var(--sf-soft)]">{sub}</span>
      </span>
      {loading ? <Spinner /> : <ChevronRight className="h-4 w-4 shrink-0 text-[var(--sf-soft)]" aria-hidden="true" />}
    </button>
  )
}
