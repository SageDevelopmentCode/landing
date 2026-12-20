'use client'

import { useState, useEffect } from 'react'
import { Board } from '../_garden/board'
import { PROGRAM_TINT, StatusPill, tintFor, type Tint } from '../_garden/status'
import { EmptyState, Skeleton } from '@/app/parent/_garden/states'
import { getAdminEnrollmentDataBulk } from '../../actions/getAdminEnrollmentDataBulk'
import type { AdminEnrollmentData } from '../../actions/getAdminEnrollmentData'
import {
  isContractComplete,
  CONTRACT_1_ID, CONTRACT_1_TOTAL_SECTIONS,
  CONTRACT_2_ID, CONTRACT_2_TOTAL_SECTIONS,
  CONTRACT_3_ID, CONTRACT_3_TOTAL_SECTIONS,
  CONTRACT_5_ID, CONTRACT_5_TOTAL_SECTIONS,
  CONTRACT_6_ID, CONTRACT_6_TOTAL_SECTIONS,
  CONTRACT_8_ID, CONTRACT_8_TOTAL_SECTIONS,
} from '@/app/types/enrollment-signatures'
import type { SignatureMap } from '@/app/types/enrollment-signatures'

type PipelineApplication = {
  id: string
  user_id: string
  student_id: string | null
  child_legal_name: string | null
  preferred_name: string | null
  g1_full_name: string | null
  g1_email: string | null
  program: string | null
  status: string
  [key: string]: unknown
}

interface EnrollmentPipelineViewProps {
  applications: PipelineApplication[]
  setSelectedApp: (app: PipelineApplication) => void
  selectedAppIds?: Set<string>
  onToggleSelection?: (id: string) => void
}

// The 8 required items and how to compute their completion
const REQUIRED_ITEMS: Array<{
  id: number
  label: string
  contractId: number | null
  contractSections: number | null
}> = [
  { id: 1,  label: 'Program Contract',       contractId: CONTRACT_1_ID, contractSections: CONTRACT_1_TOTAL_SECTIONS },
  { id: 2,  label: 'Community Agreement',     contractId: CONTRACT_2_ID, contractSections: CONTRACT_2_TOTAL_SECTIONS },
  { id: 3,  label: 'Health & Emergency Form', contractId: CONTRACT_3_ID, contractSections: CONTRACT_3_TOTAL_SECTIONS },
  { id: 5,  label: 'Immunization Records',    contractId: null,          contractSections: null },
  { id: 10, label: 'Health Info Form',        contractId: CONTRACT_8_ID, contractSections: CONTRACT_8_TOTAL_SECTIONS },
  { id: 6,  label: 'Photo Release',           contractId: CONTRACT_5_ID, contractSections: CONTRACT_5_TOTAL_SECTIONS },
  { id: 7,  label: 'Liability Release',       contractId: CONTRACT_6_ID, contractSections: CONTRACT_6_TOTAL_SECTIONS },
  { id: 9,  label: 'Registration Fee',        contractId: null,          contractSections: null },
]

function computeRequiredCompletion(
  signatureMap: SignatureMap,
  immunizationFileCount: number,
  registrationFeePaid: boolean
): { completedCount: number; completionMap: Record<number, boolean> } {
  const completionMap: Record<number, boolean> = {}
  for (const item of REQUIRED_ITEMS) {
    if (item.id === 5) {
      completionMap[5] = immunizationFileCount > 0
    } else if (item.id === 9) {
      completionMap[9] = registrationFeePaid
    } else if (item.contractId != null && item.contractSections != null) {
      completionMap[item.id] = isContractComplete(signatureMap, item.contractId, item.contractSections)
    } else {
      completionMap[item.id] = false
    }
  }
  const completedCount = Object.values(completionMap).filter(Boolean).length
  return { completedCount, completionMap }
}

const PIPELINE_STAGES: { label: string; tint: Tint; test: (n: number) => boolean }[] = [
  { label: 'Not Started', tint: 'peach', test: (n: number) => n === 0 },
  { label: 'In Progress', tint: 'butter', test: (n: number) => n >= 1 && n <= 6 },
  { label: 'Almost Done', tint: 'sky', test: (n: number) => n === 7 },
]

const PROGRAM_BADGES: Record<string, string> = {
  summer_26: 'Summer 2026',
  school_year_26_27: 'School Year',
  both: 'Both Programs',
  homeschool_drop_in: 'Drop-In',
}

function PipelineCard({
  app,
  enrollmentData,
  selected,
  onToggleSelection,
}: {
  app: PipelineApplication
  enrollmentData: AdminEnrollmentData | null
  selected?: boolean
  onToggleSelection?: (id: string) => void
}) {
  const studentId = app.student_id ?? ''
  const signatureMap = enrollmentData?.signaturesByStudent[studentId] ?? {}
  const immunizationCount = enrollmentData?.immunizationFileCountByStudent[studentId] ?? 0
  const registrationFeePaid = (app.registration_fee_paid as boolean | null) ?? false
  const isLoaded = enrollmentData !== null

  const { completedCount, completionMap } = isLoaded
    ? computeRequiredCompletion(signatureMap, immunizationCount, registrationFeePaid)
    : { completedCount: 0, completionMap: {} as Record<number, boolean> }

  const programBadge = app.program ? PROGRAM_BADGES[app.program] : null

  return (
    <>
      {onToggleSelection && (
        <label
          className="absolute -right-2 -top-2 flex h-10 w-10 cursor-pointer items-center justify-center rounded-full"
          data-row-stop
          title={app.g1_email ? 'Select application' : 'No parent email'}
        >
          <input
            type="checkbox"
            checked={selected ?? false}
            onChange={() => onToggleSelection(app.id)}
            disabled={!app.g1_email}
            className="h-4 w-4 cursor-pointer accent-[var(--sf-sage)] disabled:cursor-not-allowed disabled:opacity-40"
            aria-label={`Select ${app.child_legal_name ?? 'application'}`}
          />
        </label>
      )}
      <div className={`text-[15px] font-extrabold leading-snug ${onToggleSelection ? 'pr-7' : ''}`}>
        {app.child_legal_name ?? '—'}
      </div>
      {app.preferred_name && (
        <div className="mt-0.5 text-xs font-semibold italic text-[var(--sf-soft)]">&ldquo;{app.preferred_name}&rdquo;</div>
      )}

      {(programBadge || (isLoaded && registrationFeePaid)) && (
        <div className="mt-2 flex flex-wrap gap-1.5">
          {programBadge && (
            <StatusPill tint={tintFor(PROGRAM_TINT, app.program)} size="xs">
              {programBadge}
            </StatusPill>
          )}
          {isLoaded && registrationFeePaid && (
            <StatusPill tint="mint" size="xs">
              ✓ Paid
            </StatusPill>
          )}
        </div>
      )}

      <div className="mt-3 flex items-center gap-1">
        {isLoaded ? (
          REQUIRED_ITEMS.map((item) => (
            <span
              key={item.id}
              title={item.label}
              className={`h-2.5 w-2.5 shrink-0 rounded-full ${
                completionMap[item.id] ? 'bg-[var(--sf-sage)]' : 'bg-[var(--sf-ink)]/[0.12]'
              }`}
            />
          ))
        ) : (
          Array.from({ length: 8 }).map((_, i) => (
            <span key={i} className="h-2.5 w-2.5 shrink-0 animate-pulse rounded-full bg-[var(--sf-ink)]/[0.08]" />
          ))
        )}
        <span className="ml-1 shrink-0 text-xs font-bold tabular-nums text-[var(--sf-soft)]">
          {isLoaded ? `${completedCount} / 8` : '— / 8'}
          <span className="sr-only"> items complete</span>
        </span>
      </div>

      {app.g1_full_name && (
        <div className="mt-3 flex items-center gap-1.5 border-t border-[var(--sf-ink)]/[0.06] pt-3 text-xs font-semibold">
          <span aria-hidden="true">👤</span>
          <span className="truncate">{app.g1_full_name}</span>
        </div>
      )}
    </>
  )
}

function SkeletonCard() {
  return (
    <div className="flex flex-col gap-2" aria-hidden="true">
      <Skeleton className="h-3.5 w-3/4" />
      <Skeleton className="h-2.5 w-1/2" />
      <div className="mt-2 flex gap-1">
        {Array.from({ length: 8 }).map((_, i) => (
          <span key={i} className="h-2.5 w-2.5 rounded-full bg-[var(--sf-ink)]/[0.08]" />
        ))}
      </div>
    </div>
  )
}

export function EnrollmentPipelineView({
  applications,
  setSelectedApp,
  selectedAppIds,
  onToggleSelection,
}: EnrollmentPipelineViewProps) {
  const [enrollmentData, setEnrollmentData] = useState<AdminEnrollmentData | null>(null)
  const [isLoading, setIsLoading] = useState(true)

  const enrollingApps = applications.filter((a) => a.status === 'enrolling' && a.student_id != null)

  useEffect(() => {
    if (enrollingApps.length === 0) {
      setIsLoading(false)
      return
    }

    const pairs = enrollingApps.map((app) => ({
      parentId: app.user_id,
      studentId: app.student_id!,
    }))

    getAdminEnrollmentDataBulk(pairs).then((data) => {
      setEnrollmentData(data)
      setIsLoading(false)
    }).catch(() => {
      setIsLoading(false)
    })
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [enrollingApps.length])

  if (enrollingApps.length === 0) {
    return <EmptyState emoji="🌱" title="No applications currently enrolling" />
  }

  const getCompletedCount = (app: PipelineApplication): number => {
    if (!enrollmentData || !app.student_id) return 0
    const signatureMap = enrollmentData.signaturesByStudent[app.student_id] ?? {}
    const immunizationCount = enrollmentData.immunizationFileCountByStudent[app.student_id] ?? 0
    const registrationFeePaid = (app.registration_fee_paid as boolean | null) ?? false
    return computeRequiredCompletion(signatureMap, immunizationCount, registrationFeePaid).completedCount
  }

  return (
    <Board
      label="Enrollment pipeline"
      loading={isLoading}
      columns={PIPELINE_STAGES.map((stage) => ({
        key: stage.label,
        label: stage.label,
        tint: stage.tint,
        items: isLoading
          ? stage.label === 'In Progress'
            ? enrollingApps.slice(0, 3)
            : []
          : enrollingApps.filter((app) => stage.test(getCompletedCount(app))),
      }))}
      itemKey={(app) => app.id}
      itemLabel={(app) => `Open ${app.child_legal_name ?? 'application'}`}
      onOpen={isLoading ? undefined : setSelectedApp}
      emptyLabel={isLoading ? 'Loading…' : 'No applications'}
      renderCard={(app) =>
        isLoading ? (
          <SkeletonCard />
        ) : (
          <PipelineCard
            app={app}
            enrollmentData={enrollmentData}
            selected={selectedAppIds?.has(app.id)}
            onToggleSelection={onToggleSelection}
          />
        )
      }
    />
  )
}
