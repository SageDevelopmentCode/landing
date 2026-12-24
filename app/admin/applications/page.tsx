'use client'

import { useState, useEffect, useRef } from 'react'
import { AnimatePresence, motion } from 'framer-motion'
import { createBrowserClient } from '@supabase/ssr'
import { Mail } from 'lucide-react'

import { ApplicationDetailSidebar } from '../components/ApplicationDetailSidebar'
import type { CachedEnrollmentData } from '../components/ApplicationDetailSidebar'
import { ApplicationsBulkOutreachSidebar } from '../components/ApplicationsBulkOutreachSidebar'
import { AdminEnrollmentItemDrawer } from '../components/AdminEnrollmentItemDrawer'
import { EnrollmentPipelineView } from '../components/EnrollmentPipelineView'
import { approveApplication } from '../../actions/approveApplication'
import { updateApplicationTags } from '../../actions/updateApplicationTags'
import { PRESET_TAGS } from '../constants/applicationTags'
import { getLatestPaidSchoolYearMonths } from '@/app/actions/getLatestPaidSchoolYearMonths'
import { isSchoolYearApp } from '@/app/lib/school-year-program'
import {
  schoolYearMonthLabel,
  schoolYearMonthShort,
} from '@/shared/billing/school-year'
import { AdminPage, AdminPageHeader } from '../_garden/AdminPage'
import { DataTable, type DataColumn } from '../_garden/table'
import { FilterBar, FilterChips, SearchField } from '../_garden/filters'
import { Board } from '../_garden/board'
import { TagPicker } from '../_garden/tags'
import { useNotify } from '../_garden/feedback'
import {
  APPLICATION_STATUS_TINT,
  PROGRAM_TINT,
  StatusPill,
  TagChip,
  tagTint,
  tintFor,
  type Tint,
} from '../_garden/status'
import { Segmented } from '@/app/parent/_garden/tabs'
import { EmptyState, SkeletonList } from '@/app/parent/_garden/states'
import { CheckIcon, Spinner, btnInkSm } from '@/app/parent/_garden/ui'

const KANBAN_COLUMNS: { key: string; collapsible: boolean; label: string; tint: Tint; filter: (apps: Application[]) => Application[] }[] = [
  { key: 'in_progress',        collapsible: true,  label: 'In Progress',              tint: 'butter', filter: (apps: Application[]) => apps.filter(a => a.status === 'in_progress') },
  { key: 'in_review',          collapsible: true,  label: 'In Review',                tint: 'lav',    filter: (apps: Application[]) => apps.filter(a => a.status === 'in_review') },
  { key: 'enrolling',          collapsible: true,  label: 'Enrolling',                tint: 'sky',    filter: (apps: Application[]) => apps.filter(a => a.status === 'enrolling') },
  { key: 'enrolled',           collapsible: false, label: 'Enrolled',                 tint: 'mint',   filter: (apps: Application[]) => apps.filter(a => a.status === 'enrolled') },
  { key: 'summer_26',          collapsible: false, label: 'Summer 2026',              tint: 'butter', filter: (apps: Application[]) => apps.filter(a => a.status === 'enrolled' && (a.program === 'summer_26' || a.program === 'both')) },
  { key: 'school_year_26_27',  collapsible: false, label: 'School Year 2026–2027',    tint: 'lav',    filter: (apps: Application[]) => apps.filter(a => a.status === 'enrolled' && (a.program === 'school_year_26_27' || a.program === 'both')) },
  { key: 'homeschool_drop_in', collapsible: false, label: 'Homeschool Drop-In Program', tint: 'sky',  filter: (apps: Application[]) => apps.filter(a => a.status === 'enrolled' && a.program === 'homeschool_drop_in') },
]

const AGE_RANGES: { key: string; label: string; min: number; max: number }[] = [
  { key: '3-5',  label: 'Ages 3–5',   min: 3,  max: 5  },
  { key: '6-8',  label: 'Ages 6–8',   min: 6,  max: 8  },
  { key: '9-11', label: 'Ages 9–11',  min: 9,  max: 11 },
  { key: '12+',  label: 'Ages 12+',   min: 12, max: Infinity },
]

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

const STATUS_LABELS: Record<string, string> = {
  in_progress: 'In Progress',
  in_review: 'In Review',
  enrolling: 'Enrolling',
  enrolled: 'Enrolled',
  completed: 'Completed',
}

function formatStatus(status: string) {
  return {
    label: STATUS_LABELS[status] ?? status.replace(/_/g, ' ').replace(/\b\w/g, c => c.toUpperCase()),
    tint: tintFor(APPLICATION_STATUS_TINT, status),
  }
}

type Application = {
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
  status: string
  approved: boolean
  approved_at: string | null
  denied: boolean
  denied_at: string | null
  denied_reason: string | null
  created_at: string | null
  student_id: string | null
  admin_notes: string | null
  admin_tags: string[] | null
  is_active: boolean | null
  [key: string]: unknown
}


const appName = (app: Application) => app.child_legal_name ?? app.g1_full_name ?? 'this application'

/** Inline tag editor for a row or board card (presets + custom). */
function AppTags({
  app,
  onTagsChanged,
  allowCustom = true,
}: {
  app: Application
  onTagsChanged: (id: string, tags: string[]) => void
  allowCustom?: boolean
}) {
  return (
    <TagPicker
      tags={app.admin_tags ?? []}
      presets={PRESET_TAGS}
      presetsLabel={allowCustom ? 'Preset Tags' : 'Tags'}
      onSave={(next) => updateApplicationTags(app.id, next)}
      onSaved={(next) => onTagsChanged(app.id, next)}
      recordName={appName(app)}
      emptyLabel={allowCustom ? 'Add tag' : undefined}
      allowCustom={allowCustom}
    />
  )
}

function ProgramPill({ program }: { program: string | null }) {
  if (!program) return null
  return (
    <StatusPill tint={tintFor(PROGRAM_TINT, program)} size="xs">
      {formatProgram(program)}
    </StatusPill>
  )
}

function ApprovalPill({ app }: { app: Application }) {
  if (app.approved) return <StatusPill tint="mint" size="xs">✓ Approved</StatusPill>
  if (app.denied) return <StatusPill tint="coral" size="xs">Denied</StatusPill>
  return null
}

function Dash() {
  return (
    <span className="text-[var(--sf-soft)]/60">
      <span aria-hidden="true">—</span>
      <span className="sr-only">None</span>
    </span>
  )
}

export default function ApplicationsPage() {
  return (
    <AdminPage width="wide">
      <ApplicationsContent />
    </AdminPage>
  )
}

function ApplicationsContent() {
  const [applications, setApplications] = useState<Application[]>([])
  const [isLoading, setIsLoading] = useState(true)
  const [selectedApp, setSelectedApp] = useState<Application | null>(null)
  const [approvingId, setApprovingId] = useState<string | null>(null)
  const [view, setView] = useState<'table' | 'kanban' | 'pipeline'>('table')
  const [activeTab, setActiveTab] = useState<'active' | 'inactive'>('active')
  const [searchQuery, setSearchQuery] = useState('')
  const [selectedItemId, setSelectedItemId] = useState<number | null>(null)
  const [selectedItemStudentId, setSelectedItemStudentId] = useState<string | null>(null)
  const [drawerApp, setDrawerApp] = useState<Application | null>(null)
  const [drawerEnrollmentData, setDrawerEnrollmentData] = useState<CachedEnrollmentData | null>(null)
  const [collapsedCols, setCollapsedCols] = useState<Set<string>>(new Set(['in_progress', 'in_review', 'enrolling']))
  const [boardExcludedTags, setBoardExcludedTags] = useState<Set<string>>(new Set(["Don't Include"]))
  const [tableStatusFilter, setTableStatusFilter] = useState<Set<string>>(new Set())
  const [tableIncludeTags, setTableIncludeTags] = useState<Set<string>>(new Set())
  const [tableExcludeTags, setTableExcludeTags] = useState<Set<string>>(new Set())
  const [tableAgeRanges, setTableAgeRanges] = useState<Set<string>>(new Set())
  const [selectedAppIds, setSelectedAppIds] = useState<Set<string>>(new Set())
  const [outreachSidebarOpen, setOutreachSidebarOpen] = useState(false)
  const [latestPaidMonthByStudentId, setLatestPaidMonthByStudentId] = useState<
    Record<string, number>
  >({})
  const pendingApp = useRef<Application | null>(null)
  const notify = useNotify()

  const handleViewChange = (nextView: typeof view) => {
    setView(nextView)
    if (nextView !== 'table') {
      setTableStatusFilter(new Set())
      setTableIncludeTags(new Set())
      setTableExcludeTags(new Set())
      setTableAgeRanges(new Set())
    }
  }

  useEffect(() => {
    const supabase = createBrowserClient(
      process.env.NEXT_PUBLIC_SUPABASE_URL!,
      process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!
    )

    async function fetchData() {
      const query = supabase
        .schema('parent_app')
        .from('applications')
        .select('*')
        .order('created_at', { ascending: false })

      const { data: appsData } = await (activeTab === 'active'
        ? query.eq('is_active', true)
        : query.eq('is_active', false))

      setApplications(appsData ?? [])
      setIsLoading(false)
    }

    fetchData()
  }, [activeTab])

  useEffect(() => {
    const studentIds = applications
      .filter(
        (app) =>
          app.status === 'enrolled' &&
          app.student_id != null &&
          isSchoolYearApp(app),
      )
      .map((app) => app.student_id as string)

    if (studentIds.length === 0) {
      return
    }

    let cancelled = false
    getLatestPaidSchoolYearMonths(studentIds).then((map) => {
      if (!cancelled) setLatestPaidMonthByStudentId(map)
    })

    return () => {
      cancelled = true
    }
  }, [applications])

  const handleApproved = (id: string) => {
    const now = new Date().toISOString()
    setApplications((prev) =>
      prev.map((app) =>
        app.id === id ? { ...app, approved: true, approved_at: now } : app
      )
    )
    setSelectedApp((prev) =>
      prev?.id === id ? { ...prev, approved: true, approved_at: now } : prev
    )
  }

  const handleDenied = (id: string, reason: string) => {
    const now = new Date().toISOString()
    setApplications((prev) =>
      prev.map((app) =>
        app.id === id ? { ...app, denied: true, denied_at: now, denied_reason: reason } : app
      )
    )
    setSelectedApp((prev) =>
      prev?.id === id ? { ...prev, denied: true, denied_at: now, denied_reason: reason } : prev
    )
  }

  const handleDeactivated = (id: string) => {
    setApplications((prev) => prev.filter((app) => app.id !== id))
    setSelectedApp((prev) => (prev?.id === id ? null : prev))
  }

  const handleEnrolled = (id: string) => {
    setApplications((prev) =>
      prev.map((app) => (app.id === id ? { ...app, status: 'enrolled' } : app))
    )
    setSelectedApp((prev) =>
      prev?.id === id ? { ...prev, status: 'enrolled' } : prev
    )
  }

  const handleProgramChanged = (id: string, program: string) => {
    setApplications((prev) =>
      prev.map((app) => (app.id === id ? { ...app, program } : app))
    )
    setSelectedApp((prev) =>
      prev?.id === id ? { ...prev, program } : prev
    )
  }

  const handleTagsChanged = (id: string, tags: string[]) => {
    setApplications((prev) =>
      prev.map((app) => (app.id === id ? { ...app, admin_tags: tags } : app))
    )
    setSelectedApp((prev) =>
      prev?.id === id ? { ...prev, admin_tags: tags } : prev
    )
  }

  const handleHomeschoolPricingChanged = (id: string, useUpdated: boolean) => {
    setApplications((prev) =>
      prev.map((app) =>
        app.id === id ? { ...app, use_updated_homeschool_pricing: useUpdated } : app,
      ),
    )
    setSelectedApp((prev) =>
      prev?.id === id ? { ...prev, use_updated_homeschool_pricing: useUpdated } : prev,
    )
  }

  const handleTuitionPricingChanged = (id: string, useUpdated: boolean) => {
    setApplications((prev) =>
      prev.map((app) =>
        app.id === id ? { ...app, use_updated_tuition_pricing: useUpdated } : app,
      ),
    )
    setSelectedApp((prev) =>
      prev?.id === id ? { ...prev, use_updated_tuition_pricing: useUpdated } : prev,
    )
  }

  function handleItemClick(itemId: number, studentId: string, data: CachedEnrollmentData | null) {
    pendingApp.current = selectedApp
    setSelectedApp(null)
    setTimeout(() => {
      setDrawerApp(pendingApp.current)
      setDrawerEnrollmentData(data)
      setSelectedItemId(itemId)
      setSelectedItemStudentId(studentId)
    }, 350)
  }

  function handleItemDrawerClose() {
    setSelectedItemId(null)
    setSelectedItemStudentId(null)
    setDrawerApp(null)
    setDrawerEnrollmentData(null)
    if (pendingApp.current) {
      setSelectedApp(pendingApp.current)
      pendingApp.current = null
    }
  }

  const handleRowApprove = async (e: React.MouseEvent | null, app: Application) => {
    e?.stopPropagation()
    if (app.approved || approvingId === app.id) return
    setApprovingId(app.id)
    let result: Awaited<ReturnType<typeof approveApplication>> | null = null
    try {
      result = await approveApplication(app.id)
    } catch {
      result = null
    }
    setApprovingId(null)
    const ok = notify(result, {
      success: `Approved · ${appName(app)}`,
      error: `Couldn't approve · ${appName(app)}`,
      retry: () => void handleRowApprove(null, app),
    })
    if (ok) {
      handleApproved(app.id)
    }
  }

  const filteredApplications = searchQuery
    ? applications.filter((app) => {
        const q = searchQuery.toLowerCase()
        return (
          app.g1_full_name?.toLowerCase().includes(q) ||
          app.g1_email?.toLowerCase().includes(q) ||
          app.child_legal_name?.toLowerCase().includes(q) ||
          app.preferred_name?.toLowerCase().includes(q) ||
          app.child_grade?.toLowerCase().includes(q) ||
          app.program?.toLowerCase().includes(q)
        )
      })
    : applications

  const kanbanApplications = boardExcludedTags.size === 0
    ? filteredApplications
    : filteredApplications.filter(app =>
        !(app.admin_tags ?? []).some(t => boardExcludedTags.has(t))
      )

  const tableFilteredApplications = filteredApplications.filter(app => {
    if (tableStatusFilter.size > 0 && !tableStatusFilter.has(app.status)) return false
    if (tableIncludeTags.size > 0 && !(app.admin_tags ?? []).some(t => tableIncludeTags.has(t))) return false
    if (tableExcludeTags.size > 0 && (app.admin_tags ?? []).some(t => tableExcludeTags.has(t))) return false
    if (tableAgeRanges.size > 0) {
      const age = app.child_age
      const inRange = AGE_RANGES.some(r => tableAgeRanges.has(r.key) && age != null && age >= r.min && age <= r.max)
      if (!inRange) return false
    }
    return true
  })

  const toggleBoardExcludeTag = (tag: string) => {
    setBoardExcludedTags(prev => {
      const next = new Set(prev)
      if (next.has(tag)) next.delete(tag)
      else next.add(tag)
      return next
    })
  }

  const toggleTableStatus = (status: string) => {
    setTableStatusFilter(prev => {
      const next = new Set(prev)
      if (next.has(status)) next.delete(status)
      else next.add(status)
      return next
    })
  }

  const toggleTableIncludeTag = (tag: string) => {
    setTableIncludeTags(prev => {
      const next = new Set(prev)
      if (next.has(tag)) next.delete(tag)
      else next.add(tag)
      return next
    })
  }

  const toggleTableExcludeTag = (tag: string) => {
    setTableExcludeTags(prev => {
      const next = new Set(prev)
      if (next.has(tag)) next.delete(tag)
      else next.add(tag)
      return next
    })
  }

  const toggleTableAgeRange = (key: string) => {
    setTableAgeRanges(prev => {
      const next = new Set(prev)
      if (next.has(key)) next.delete(key)
      else next.add(key)
      return next
    })
  }

  const pipelineApplications = filteredApplications.filter(
    (app) => app.status === 'enrolling' && app.student_id != null,
  )

  const visibleApplicationsForSelection =
    view === 'table'
      ? tableFilteredApplications
      : view === 'kanban'
        ? kanbanApplications
        : pipelineApplications

  const selectableVisibleApplications = visibleApplicationsForSelection.filter(
    (app) => app.g1_email,
  )

  const allVisibleSelected =
    selectableVisibleApplications.length > 0 &&
    selectableVisibleApplications.every((app) => selectedAppIds.has(app.id))

  const toggleAppSelection = (id: string) => {
    setSelectedAppIds((prev) => {
      const next = new Set(prev)
      if (next.has(id)) {
        next.delete(id)
      } else {
        next.add(id)
      }
      return next
    })
  }

  const toggleSelectAllVisible = () => {
    setSelectedAppIds((prev) => {
      const next = new Set(prev)
      if (allVisibleSelected) {
        for (const app of selectableVisibleApplications) {
          next.delete(app.id)
        }
      } else {
        for (const app of selectableVisibleApplications) {
          next.add(app.id)
        }
      }
      return next
    })
  }

  const clearSelection = () => setSelectedAppIds(new Set())

  const toggleCollapse = (key: string) => {
    setCollapsedCols(prev => {
      const next = new Set(prev)
      if (next.has(key)) next.delete(key)
      else next.add(key)
      return next
    })
  }

  const paidMonthPill = (app: Application) =>
    app.status === 'enrolled' &&
    app.student_id != null &&
    isSchoolYearApp(app) &&
    latestPaidMonthByStudentId[app.student_id] != null ? (
      <span title={`Paid for ${schoolYearMonthLabel(latestPaidMonthByStudentId[app.student_id])}`}>
        <StatusPill tint="mint" size="xs">
          Paid for{' '}
          {schoolYearMonthShort(latestPaidMonthByStudentId[app.student_id])}
        </StatusPill>
      </span>
    ) : null

  const columns: DataColumn<Application>[] = [
    {
      key: 'parent',
      label: 'Parent',
      render: (app) => (
        <div className="min-w-0">
          <div className="truncate font-extrabold">{app.g1_full_name ?? '—'}</div>
          <div className="truncate text-xs font-semibold text-[var(--sf-soft)]">{app.g1_email ?? '—'}</div>
        </div>
      ),
    },
    {
      key: 'child',
      label: 'Child Name',
      render: (app) => (
        <div className="min-w-0">
          <div className="truncate text-sm font-semibold">{app.child_legal_name ?? '—'}</div>
          {app.preferred_name && (
            <div className="truncate text-xs font-semibold text-[var(--sf-soft)]">&ldquo;{app.preferred_name}&rdquo;</div>
          )}
        </div>
      ),
    },
    {
      key: 'age',
      label: 'Age / Grade',
      width: '6.5rem',
      render: (app) => (
        <div className="min-w-0 text-xs font-semibold">
          <div>{app.child_age != null ? `Age ${app.child_age}` : '—'}</div>
          {app.child_grade && <div className="truncate text-[var(--sf-soft)]">{app.child_grade}</div>}
        </div>
      ),
    },
    {
      key: 'program',
      label: 'Program',
      render: (app) => (app.program ? <ProgramPill program={app.program} /> : <Dash />),
    },
    {
      key: 'status',
      label: 'Status',
      width: '7.5rem',
      render: (app) => {
        const s = formatStatus(app.status)
        return <StatusPill tint={s.tint} size="xs" dot>{s.label}</StatusPill>
      },
    },
    {
      key: 'approved',
      label: 'Approved',
      width: '7rem',
      render: (app) => (app.approved || app.denied ? <ApprovalPill app={app} /> : <Dash />),
    },
    {
      key: 'tags',
      label: 'Tags',
      render: (app) => <AppTags app={app} onTagsChanged={handleTagsChanged} />,
    },
    {
      key: 'submitted',
      label: 'Submitted',
      width: '6.5rem',
      render: (app) => (
        <span className="text-xs font-semibold tabular-nums text-[var(--sf-soft)]">
          {app.created_at ? new Date(app.created_at).toLocaleDateString() : '—'}
        </span>
      ),
    },
    {
      key: 'actions',
      label: 'Actions',
      width: '10.5rem',
      render: (app) => {
        const isApproving = approvingId === app.id
        return (
          <div className="flex items-center gap-1.5" data-row-stop>
            <button
              type="button"
              onClick={(e) => { e.stopPropagation(); setSelectedApp(app) }}
              className="inline-flex min-h-9 items-center rounded-full bg-white px-3 text-xs font-extrabold ring-1 ring-[var(--sf-ink)]/15 transition hover:bg-[var(--sf-butter)]/50 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-[var(--sf-sky)] cursor-pointer"
            >
              View
              <span className="sr-only"> {appName(app)}</span>
            </button>
            <button
              type="button"
              onClick={(e) => handleRowApprove(e, app)}
              disabled={app.approved || app.denied || isApproving}
              aria-busy={isApproving || undefined}
              className={`inline-flex min-h-9 items-center gap-1 rounded-full px-3 text-xs font-extrabold transition focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-[var(--sf-sky)] ${
                app.approved
                  ? 'bg-[var(--sf-mint)] text-[var(--sf-sage-deep)]'
                  : app.denied || isApproving
                  ? 'cursor-not-allowed bg-[var(--sf-sage)] text-white opacity-60'
                  : 'cursor-pointer bg-[var(--sf-sage)] text-white shadow-[0_3px_0_0_var(--sf-sage-deep)] hover:-translate-y-0.5'
              }`}
            >
              {isApproving ? <Spinner className="h-3 w-3" /> : app.approved ? <CheckIcon className="h-3 w-3" /> : null}
              {isApproving ? '...' : app.approved ? 'Approved' : 'Approve'}
              <span className="sr-only"> {appName(app)}</span>
            </button>
          </div>
        )
      },
    },
  ]

  const tableFilterCount = tableStatusFilter.size + tableIncludeTags.size + tableExcludeTags.size + tableAgeRanges.size
  const visibleCount =
    view === 'table' ? tableFilteredApplications.length : view === 'kanban' ? kanbanApplications.length : pipelineApplications.length

  const search = (
    <SearchField value={searchQuery} onChange={setSearchQuery} placeholder="Search..." label="Search applications" />
  )

  return (
    <>
      <AdminPageHeader
        title="Applications"
        subtitle={
          isLoading
            ? 'Loading...'
            : `${filteredApplications.length}${searchQuery ? ` of ${applications.length}` : ''} application${filteredApplications.length !== 1 ? 's' : ''}`
        }
        actions={
          <>
            {selectedAppIds.size > 0 && (
              <span className="inline-flex min-h-9 items-center gap-1 rounded-full bg-[var(--sf-butter)] px-3 text-xs font-extrabold text-[#7a5b00]">
                {selectedAppIds.size} selected
              </span>
            )}
            <button
              type="button"
              onClick={() => setOutreachSidebarOpen(true)}
              className={btnInkSm}
              aria-haspopup="dialog"
            >
              <Mail className="h-4 w-4" aria-hidden="true" />
              Outreach
            </button>
          </>
        }
      />

      <div className="flex flex-wrap items-center gap-2.5">
        <Segmented
          label="Applications"
          value={activeTab}
          onChange={(tab) => { setActiveTab(tab); setSelectedApp(null); setSearchQuery('') }}
          options={[
            { value: 'active', label: 'Active' },
            { value: 'inactive', label: 'Inactive' },
          ]}
        />
        <Segmented
          label="View"
          value={view}
          onChange={handleViewChange}
          options={[
            { value: 'table', label: 'Table' },
            { value: 'kanban', label: 'Board' },
            { value: 'pipeline', label: 'Pipeline' },
          ]}
        />
      </div>

      {isLoading ? (
        <SkeletonList rows={6} rowClassName="h-14" label="Loading..." />
      ) : (
        <>
          {view === 'table' ? (
            <FilterBar
              search={search}
              activeCount={tableFilterCount}
              resultCount={tableFilteredApplications.length}
              resultNoun={tableFilteredApplications.length === 1 ? 'application' : 'applications'}
              onClear={() => {
                setTableStatusFilter(new Set())
                setTableIncludeTags(new Set())
                setTableExcludeTags(new Set())
                setTableAgeRanges(new Set())
              }}
            >
              <FilterChips
                label="Status"
                options={Object.keys(STATUS_LABELS).map((key) => ({
                  value: key,
                  label: STATUS_LABELS[key],
                  tint: tintFor(APPLICATION_STATUS_TINT, key),
                }))}
                isActive={(v) => tableStatusFilter.has(v)}
                onToggle={toggleTableStatus}
                onClear={() => setTableStatusFilter(new Set())}
              />
              <FilterChips
                label="Show tag"
                options={PRESET_TAGS.map((tag) => ({ value: tag, label: tag, tint: tagTint(tag) }))}
                isActive={(v) => tableIncludeTags.has(v)}
                onToggle={toggleTableIncludeTag}
                onClear={() => setTableIncludeTags(new Set())}
              />
              <FilterChips
                label="Exclude tag"
                variant="exclude"
                options={PRESET_TAGS.map((tag) => ({ value: tag, label: tag }))}
                isActive={(v) => tableExcludeTags.has(v)}
                onToggle={toggleTableExcludeTag}
                onClear={() => setTableExcludeTags(new Set())}
                clearLabel="Clear all"
              />
              <FilterChips
                label="Age"
                options={AGE_RANGES.map((r) => ({ value: r.key, label: r.label, tint: 'sky' as const }))}
                isActive={(v) => tableAgeRanges.has(v)}
                onToggle={toggleTableAgeRange}
                onClear={() => setTableAgeRanges(new Set())}
              />
            </FilterBar>
          ) : view === 'kanban' ? (
            <FilterBar
              search={search}
              activeCount={boardExcludedTags.size}
              resultCount={kanbanApplications.length}
              resultNoun={kanbanApplications.length === 1 ? 'application' : 'applications'}
              onClear={() => setBoardExcludedTags(new Set())}
            >
              <FilterChips
                label="Exclude"
                variant="exclude"
                options={PRESET_TAGS.map((tag) => ({ value: tag, label: tag }))}
                isActive={(v) => boardExcludedTags.has(v)}
                onToggle={toggleBoardExcludeTag}
                onClear={() => setBoardExcludedTags(new Set())}
                clearLabel="Clear all"
              />
            </FilterBar>
          ) : (
            <FilterBar search={search} activeCount={0} resultCount={visibleCount} />
          )}

          <AnimatePresence mode="wait">
            {view === 'table' ? (
              <motion.div
                key="table"
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                transition={{ duration: 0.15 }}
              >
                {tableFilteredApplications.length > 0 ? (
                  <DataTable
                    caption="Applications"
                    columns={columns}
                    rows={tableFilteredApplications}
                    rowKey={(app) => app.id}
                    rowLabel={(app) => `Open ${appName(app)}`}
                    onRowClick={setSelectedApp}
                    activeKey={selectedApp?.id ?? null}
                    cardsBelow="lg"
                    selection={{
                      selected: selectedAppIds,
                      onToggle: toggleAppSelection,
                      onToggleAll: () => toggleSelectAllVisible(),
                      label: (id) => `Select ${applications.find((a) => a.id === id)?.child_legal_name ?? 'application'}`,
                      isSelectable: (id) => !!applications.find((a) => a.id === id)?.g1_email,
                      disabledReason: () => 'No parent email',
                    }}
                    renderCard={(app) => (
                      <ApplicationCard app={app} paidPill={paidMonthPill(app)} />
                    )}
                  />
                ) : (
                  <EmptyState emoji="🌱" title="No applications yet" />
                )}
              </motion.div>
            ) : view === 'pipeline' ? (
              <motion.div
                key="pipeline"
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                transition={{ duration: 0.15 }}
              >
                <EnrollmentPipelineView
                  applications={filteredApplications as Parameters<typeof EnrollmentPipelineView>[0]['applications']}
                  setSelectedApp={(app) => setSelectedApp(app as Application)}
                  selectedAppIds={selectedAppIds}
                  onToggleSelection={toggleAppSelection}
                />
              </motion.div>
            ) : (
              <motion.div
                key="kanban"
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                transition={{ duration: 0.15 }}
                className="min-w-0"
              >
                <Board
                  label="Applications board"
                  columns={KANBAN_COLUMNS.map((col) => ({
                    key: col.key,
                    label: col.label,
                    tint: col.tint,
                    collapsible: col.collapsible,
                    items: col.filter(kanbanApplications),
                  }))}
                  collapsed={collapsedCols}
                  onToggleCollapse={toggleCollapse}
                  itemKey={(app) => app.id}
                  itemLabel={(app) => `Open ${appName(app)}`}
                  onOpen={setSelectedApp}
                  isActive={(app) => selectedApp?.id === app.id}
                  emptyLabel="No applications"
                  renderCard={(app) => (
                    <KanbanCard
                      app={app}
                      paidPill={paidMonthPill(app)}
                      selected={selectedAppIds.has(app.id)}
                      onToggleSelected={() => toggleAppSelection(app.id)}
                      onTagsChanged={handleTagsChanged}
                    />
                  )}
                />
              </motion.div>
            )}
          </AnimatePresence>
        </>
      )}

      {selectedApp && (
        <ApplicationDetailSidebar
          application={selectedApp}
          onClose={() => setSelectedApp(null)}
          onApproved={handleApproved}
          onDenied={handleDenied}
          onDeactivated={handleDeactivated}
          onEnrolled={handleEnrolled}
          onItemClick={handleItemClick}
          onProgramChanged={handleProgramChanged}
          onHomeschoolPricingChanged={handleHomeschoolPricingChanged}
          onTuitionPricingChanged={handleTuitionPricingChanged}
          onTagsChanged={handleTagsChanged}
        />
      )}

      <AdminEnrollmentItemDrawer
        itemId={selectedItemId}
        studentId={selectedItemStudentId}
        app={drawerApp}
        enrollmentData={drawerEnrollmentData}
        onClose={handleItemDrawerClose}
      />

      <ApplicationsBulkOutreachSidebar
        isOpen={outreachSidebarOpen}
        onClose={() => setOutreachSidebarOpen(false)}
        selectedAppIds={selectedAppIds}
        onClearSelection={clearSelection}
      />
    </>
  )
}

/** Phone card for the table view (tap opens the sheet). */
function ApplicationCard({ app, paidPill }: { app: Application; paidPill: React.ReactNode }) {
  const s = formatStatus(app.status)
  return (
    <>
      <div className="mb-2 flex items-center justify-between gap-2">
        <div className="flex min-w-0 flex-wrap items-center gap-1.5">
          <StatusPill tint={s.tint} size="xs" dot>{s.label}</StatusPill>
          <ApprovalPill app={app} />
          {paidPill}
        </div>
        <span className="shrink-0 text-xs font-bold tabular-nums text-[var(--sf-soft)]">
          {app.created_at ? new Date(app.created_at).toLocaleDateString() : '—'}
        </span>
      </div>
      <p className="truncate text-base font-extrabold">
        {app.child_legal_name ?? '—'}
        {app.preferred_name ? <span className="font-semibold text-[var(--sf-soft)]"> &ldquo;{app.preferred_name}&rdquo;</span> : null}
      </p>
      <p className="truncate text-sm font-semibold text-[var(--sf-soft)]">
        {app.g1_full_name ?? '—'}
        {app.g1_email ? ` · ${app.g1_email}` : ''}
      </p>
      <div className="mt-2 flex flex-wrap items-center gap-1.5">
        <ProgramPill program={app.program} />
        {app.child_age != null ? <span className="text-xs font-bold text-[var(--sf-sage-deep)]">Age {app.child_age}</span> : null}
        {app.child_grade ? <span className="text-xs font-bold text-[var(--sf-soft)]">· {app.child_grade}</span> : null}
      </div>
      {(app.admin_tags ?? []).length > 0 ? (
        <div className="mt-2 flex flex-wrap gap-1">
          {(app.admin_tags ?? []).map((tag) => (
            <TagChip key={tag} tag={tag} size="xs" />
          ))}
        </div>
      ) : null}
    </>
  )
}

const BOARD_PROGRAM_LABEL: Record<string, string> = {
  summer_26: 'Summer 2026',
  school_year_26_27: 'School Year',
  both: 'Both Programs',
}

/** Board card: name + paid month, tags (presets), program + grade, parent. */
function KanbanCard({
  app,
  paidPill,
  selected,
  onToggleSelected,
  onTagsChanged,
}: {
  app: Application
  paidPill: React.ReactNode
  selected: boolean
  onToggleSelected: () => void
  onTagsChanged: (id: string, tags: string[]) => void
}) {
  return (
    <>
      <label
        className="absolute -right-2 -top-2 flex h-10 w-10 cursor-pointer items-center justify-center rounded-full"
        data-row-stop
        title={app.g1_email ? 'Select application' : 'No parent email'}
      >
        <input
          type="checkbox"
          checked={selected}
          onChange={onToggleSelected}
          disabled={!app.g1_email}
          aria-label={`Select ${app.child_legal_name ?? 'application'}`}
          className="h-4 w-4 cursor-pointer accent-[var(--sf-sage)] disabled:cursor-not-allowed disabled:opacity-40"
        />
      </label>
      <div className="flex flex-wrap items-center gap-1.5 pr-7 text-[15px] font-extrabold leading-snug">
        <span>{app.child_legal_name ?? '—'}</span>
        {paidPill}
      </div>

      <div className="mt-1.5">
        <AppTags app={app} onTagsChanged={onTagsChanged} allowCustom={false} />
      </div>

      <div className="mt-2.5 flex flex-wrap gap-1.5">
        {app.program && BOARD_PROGRAM_LABEL[app.program] ? (
          <StatusPill tint={tintFor(PROGRAM_TINT, app.program)} size="xs">
            {BOARD_PROGRAM_LABEL[app.program]}
          </StatusPill>
        ) : null}
        {app.program === 'homeschool_drop_in' && app.drop_in_program ? (
          <StatusPill tint="sky" size="xs">
            {formatProgram(app.drop_in_program as string)}
          </StatusPill>
        ) : null}
        {app.child_grade ? (
          <span className="inline-flex items-center rounded-full bg-[var(--sf-ink)]/[0.06] px-2 py-0.5 text-[11px] font-extrabold text-[var(--sf-soft)]">
            Grade {app.child_grade}
          </span>
        ) : null}
      </div>

      {app.g1_full_name ? (
        <div className="mt-3 flex items-center gap-1.5 border-t border-[var(--sf-ink)]/[0.06] pt-3 text-xs font-semibold">
          <span aria-hidden="true">👤</span>
          <span className="truncate">{app.g1_full_name}</span>
          {app.g1_relationship ? <span className="shrink-0 text-[var(--sf-soft)]">· {app.g1_relationship}</span> : null}
        </div>
      ) : null}
    </>
  )
}
