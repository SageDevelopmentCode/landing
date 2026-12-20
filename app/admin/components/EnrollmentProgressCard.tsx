'use client'

import {
  FileText,
  Users,
  Heart,
  Pill,
  ShieldCheck,
  Camera,
  AlertTriangle,
  UserPlus,
  CreditCard,
  CheckCircle,
  Upload,
  PenLine,
  ClipboardList,
} from 'lucide-react'
import type { StudentSignatureMap, SignatureMap } from '@/app/types/enrollment-signatures'
import {
  ENROLLMENT_CHECKLIST_ITEMS,
  ENROLLMENT_CHECKLIST_TOTAL_COUNT,
  computeIsEnrollmentComplete,
  isChecklistItemComplete,
} from '@/app/lib/enrollment-checklist'
import { useState } from 'react'
import { PillTabs } from '@/app/parent/_garden/tabs'
import { TINT_PILL, type Tint } from '../_garden/status'

export type ApprovedApplication = {
  id: string
  user_id: string
  student_id: string
  child_legal_name: string | null
  preferred_name: string | null
  registration_fee_paid: boolean | null
}

export interface EnrollmentProgressCardProps {
  apps: ApprovedApplication[]
  signaturesByStudent: StudentSignatureMap
  immunizationFileCountByStudent: Record<string, number>
  registrationFeePaidByStudent: Record<string, boolean>
  initialActiveStudentId?: string
  onItemClick?: (itemId: number, studentId: string) => void
}

const CHECKLIST_ICONS: Record<number, { icon: React.ReactNode; tint: Tint }> = {
  1: { icon: <FileText className="h-4 w-4" />, tint: 'sky' },
  2: { icon: <Users className="h-4 w-4" />, tint: 'lav' },
  3: { icon: <Heart className="h-4 w-4" />, tint: 'coral' },
  4: { icon: <Pill className="h-4 w-4" />, tint: 'peach' },
  5: { icon: <ShieldCheck className="h-4 w-4" />, tint: 'mint' },
  6: { icon: <Camera className="h-4 w-4" />, tint: 'sky' },
  7: { icon: <AlertTriangle className="h-4 w-4" />, tint: 'butter' },
  8: { icon: <UserPlus className="h-4 w-4" />, tint: 'lav' },
  9: { icon: <CreditCard className="h-4 w-4" />, tint: 'mint' },
  10: { icon: <ClipboardList className="h-4 w-4" />, tint: 'sky' },
}

const checklistItems = ENROLLMENT_CHECKLIST_ITEMS
const totalCount = ENROLLMENT_CHECKLIST_TOTAL_COUNT

function Badge({ tint, icon, children }: { tint: Tint | 'none'; icon?: React.ReactNode; children: React.ReactNode }) {
  return (
    <span
      className={`inline-flex items-center gap-1 whitespace-nowrap rounded-full px-2 py-0.5 text-[11px] font-extrabold ${
        tint === 'none' ? 'bg-[var(--sf-ink)]/[0.06] text-[var(--sf-soft)]' : TINT_PILL[tint]
      }`}
    >
      {icon ? <span aria-hidden="true" className="inline-flex">{icon}</span> : null}
      {children}
    </span>
  )
}

function StudentChecklist({
  signatureMap,
  immunizationFileCount,
  registrationFeePaid,
  studentId,
  onItemClick,
}: {
  signatureMap: SignatureMap
  immunizationFileCount: number
  registrationFeePaid: boolean
  studentId: string
  onItemClick?: (itemId: number, studentId: string) => void
}) {
  const completedCount = checklistItems.filter((item) =>
    isChecklistItemComplete(item, signatureMap, immunizationFileCount, registrationFeePaid)
  ).length

  const isEnrollmentComplete = computeIsEnrollmentComplete(
    signatureMap,
    immunizationFileCount,
    registrationFeePaid
  )

  const progressPercent = Math.round((completedCount / totalCount) * 100)

  return (
    <div>
      {isEnrollmentComplete && (
        <div className="mb-3 flex items-start gap-3 rounded-[24px] bg-[var(--sf-mint)] px-5 py-4">
          <span className="mt-0.5 text-2xl leading-none" aria-hidden="true">🎉</span>
          <div>
            <h3 className="mb-0.5 text-base font-extrabold text-[var(--sf-sage-deep)]">
              Enrollment Confirmed!
            </h3>
            <p className="text-sm font-semibold text-[var(--sf-sage-deep)]/90">
              All required enrollment steps have been completed.
            </p>
          </div>
        </div>
      )}

      <div className="mb-3 rounded-[24px] bg-white px-5 py-4 ring-1 ring-[var(--sf-ink)]/[0.06]">
        <div className="mb-3">
          <h3 className="mb-0.5 text-base font-extrabold">
            Enrollment Checklist
          </h3>
          <p className="mt-0.5 text-xs font-bold text-[var(--sf-soft)]">
            {completedCount} of {totalCount} steps completed
          </p>
        </div>
        <div
          className="h-2.5 w-full overflow-hidden rounded-full bg-[var(--sf-ink)]/[0.08]"
          role="progressbar"
          aria-valuemin={0}
          aria-valuemax={totalCount}
          aria-valuenow={completedCount}
          aria-label="Enrollment checklist progress"
        >
          <div
            className="h-full rounded-full bg-[var(--sf-sage)] transition-all duration-300"
            style={{ width: `${progressPercent}%` }}
          />
        </div>
        <p className="mt-2 text-xs font-bold text-[var(--sf-soft)]">
          {isEnrollmentComplete
            ? 'All steps complete — enrollment is finalized!'
            : `${totalCount - completedCount} step${totalCount - completedCount !== 1 ? 's' : ''} remaining`}
        </p>
      </div>

      <ul className="mb-4 flex flex-col gap-2">
        {checklistItems.map((item) => {
          const isImmunization = item.id === 5
          const isRegistrationFee = item.id === 9
          const isComplete = isChecklistItemComplete(
            item,
            signatureMap,
            immunizationFileCount,
            registrationFeePaid
          )
          const iconMeta = CHECKLIST_ICONS[item.id]

          const signedCount =
            item.contractId && item.contractSections
              ? Object.keys(signatureMap).filter((k) =>
                  k.startsWith(`${item.contractId}-`)
                ).length
              : 0

          const isInProgress =
            item.isContract && item.contractId != null && signedCount > 0 && !isComplete

          const clickable = !!onItemClick
          const inner = (
            <>
              <span
                className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-full ${
                  isComplete ? 'bg-[var(--sf-mint)] text-[var(--sf-sage-deep)]' : TINT_PILL[iconMeta.tint]
                }`}
                aria-hidden="true"
              >
                {isComplete ? <CheckCircle className="h-4 w-4" /> : iconMeta.icon}
              </span>
              <span className="min-w-0 flex-1">
                <span className={`block truncate text-sm font-extrabold ${isComplete ? 'text-[var(--sf-sage-deep)]' : ''}`}>
                  {item.title}
                </span>
                <span className="block truncate text-xs font-semibold text-[var(--sf-soft)]">
                  {item.subtitle}
                </span>
              </span>
              <span className="flex shrink-0 flex-wrap items-center justify-end gap-1.5">
                {isRegistrationFee ? (
                  isComplete ? (
                    <Badge tint="mint" icon={<CheckCircle className="h-3 w-3" />}>Paid</Badge>
                  ) : (
                    <Badge tint="none" icon={<CreditCard className="h-3 w-3" />}>Unpaid</Badge>
                  )
                ) : isImmunization ? (
                  isComplete ? (
                    <Badge tint="mint" icon={<CheckCircle className="h-3 w-3" />}>Uploaded</Badge>
                  ) : (
                    <Badge tint="none" icon={<Upload className="h-3 w-3" />}>Not uploaded</Badge>
                  )
                ) : item.isContract ? (
                  isComplete ? (
                    <Badge tint="mint" icon={<CheckCircle className="h-3 w-3" />}>Complete</Badge>
                  ) : isInProgress ? (
                    <Badge tint="sky" icon={<PenLine className="h-3 w-3" />}>
                      {signedCount} / {item.contractSections} signed
                    </Badge>
                  ) : (
                    <Badge tint="none" icon={<PenLine className="h-3 w-3" />}>Not started</Badge>
                  )
                ) : null}
                {!item.required && <Badge tint="none">Optional</Badge>}
              </span>
            </>
          )
          const rowCls = `flex w-full items-center gap-3 rounded-[20px] px-4 py-3 text-left ring-1 transition ${
            isComplete ? 'bg-[var(--sf-mint)]/45 ring-[var(--sf-sage)]/25' : 'bg-white ring-[var(--sf-ink)]/[0.06]'
          }`
          return (
            <li key={item.id}>
              {clickable ? (
                <button
                  type="button"
                  onClick={() => onItemClick(item.id, studentId)}
                  className={`${rowCls} cursor-pointer hover:-translate-y-0.5 hover:shadow-[0_3px_0_0_rgba(43,42,38,0.06)] focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-[var(--sf-sky)]`}
                >
                  {inner}
                </button>
              ) : (
                <div className={rowCls}>{inner}</div>
              )}
            </li>
          )
        })}
      </ul>
    </div>
  )
}

export function EnrollmentProgressCard({
  apps,
  signaturesByStudent,
  immunizationFileCountByStudent,
  registrationFeePaidByStudent,
  initialActiveStudentId,
  onItemClick,
}: EnrollmentProgressCardProps) {
  const initialIndex = initialActiveStudentId
    ? Math.max(apps.findIndex((a) => a.student_id === initialActiveStudentId), 0)
    : 0
  const [activeIndex, setActiveIndex] = useState(initialIndex)

  if (apps.length === 0) {
    return (
      <div className="mb-4 rounded-[24px] bg-white px-5 py-5 ring-1 ring-[var(--sf-ink)]/[0.06]">
        <p className="text-sm font-semibold text-[var(--sf-soft)]">No enrolled students found.</p>
      </div>
    )
  }

  const activeApp = apps[activeIndex] ?? apps[0]
  const activeStudentId = activeApp.student_id

  const signatureMap = signaturesByStudent[activeStudentId] ?? {}
  const immunizationFileCount = immunizationFileCountByStudent[activeStudentId] ?? 0
  const registrationFeePaid = registrationFeePaidByStudent[activeStudentId] ?? false

  return (
    <div>
      {apps.length > 1 && (
        <PillTabs
          label="Student"
          size="sm"
          className="mb-3 !mx-0 !px-0"
          value={String(activeIndex)}
          onChange={(v) => setActiveIndex(Number(v))}
          options={apps.map((app, index) => {
            const sid = app.student_id
            const isComplete = computeIsEnrollmentComplete(
              signaturesByStudent[sid] ?? {},
              immunizationFileCountByStudent[sid] ?? 0,
              registrationFeePaidByStudent[sid] ?? false
            )
            return {
              value: String(index),
              label: app.preferred_name ?? app.child_legal_name ?? 'Student',
              icon: isComplete ? <CheckCircle className="h-3.5 w-3.5" /> : undefined,
            }
          })}
        />
      )}

      <StudentChecklist
        signatureMap={signatureMap}
        immunizationFileCount={immunizationFileCount}
        registrationFeePaid={registrationFeePaid}
        studentId={activeStudentId}
        onItemClick={onItemClick}
      />
    </div>
  )
}
