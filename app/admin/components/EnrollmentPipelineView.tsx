'use client'

import { useState, useEffect } from 'react'
import { Board } from '../_garden/board'
import { PROGRAM_TINT, StatusPill, tintFor, type Tint } from '../_garden/status'
import { EmptyState, Skeleton } from '@/app/parent/_garden/states'
import { getAdminEnrollmentDataBulk } from '../../actions/getAdminEnrollmentDataBulk'
import type { AdminEnrollmentData } from '../../actions/getAdminEnrollmentData'
import { isChecklistItemComplete, requiredItemsFor } from '@/app/lib/enrollment-checklist'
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

/** A child's required steps (they depend on what the family signed) and which are done. */
function requiredProgress(signatureMap: SignatureMap, immunizationFileCount: number, registrationFeePaid: boolean) {
  const steps = requiredItemsFor(signatureMap).map((item) => ({
    id: item.id,
    title: item.title,
    done: isChecklistItemComplete(item, signatureMap, immunizationFileCount, registrationFeePaid),
  }))
  return { steps, done: steps.filter((s) => s.done).length, total: steps.length }
}

const PIPELINE_STAGES: { label: string; tint: Tint; test: (done: number, total: number) => boolean }[] = [
  { label: 'Not Started', tint: 'peach', test: (done) => done === 0 },
  { label: 'In Progress', tint: 'butter', test: (done, total) => done >= 1 && done < total - 1 },
  { label: 'Almost Done', tint: 'sky', test: (done, total) => done > 0 && done >= total - 1 },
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

  const progress = requiredProgress(signatureMap, immunizationCount, registrationFeePaid)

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
          progress.steps.map((item) => (
            <span
              key={item.id}
              title={item.title}
              className={`h-2.5 w-2.5 shrink-0 rounded-full ${
                item.done ? 'bg-[var(--sf-sage)]' : 'bg-[var(--sf-ink)]/[0.12]'
              }`}
            />
          ))
        ) : (
          Array.from({ length: 8 }).map((_, i) => (
            <span key={i} className="h-2.5 w-2.5 shrink-0 animate-pulse rounded-full bg-[var(--sf-ink)]/[0.08]" />
          ))
        )}
        <span className="ml-1 shrink-0 text-xs font-bold tabular-nums text-[var(--sf-soft)]">
          {isLoaded ? `${progress.done} / ${progress.total}` : '—'}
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

  const isInStage = (app: PipelineApplication, stage: (typeof PIPELINE_STAGES)[number]): boolean => {
    if (!enrollmentData || !app.student_id) return stage.test(0, 1)
    const signatureMap = enrollmentData.signaturesByStudent[app.student_id] ?? {}
    const immunizationCount = enrollmentData.immunizationFileCountByStudent[app.student_id] ?? 0
    const registrationFeePaid = (app.registration_fee_paid as boolean | null) ?? false
    const { done, total } = requiredProgress(signatureMap, immunizationCount, registrationFeePaid)
    return stage.test(done, total)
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
          : enrollingApps.filter((app) => isInStage(app, stage)),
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
