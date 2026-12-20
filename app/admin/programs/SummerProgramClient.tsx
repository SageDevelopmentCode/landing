'use client'

import { useState, useEffect } from 'react'
import { Check, ChevronLeft, ChevronRight, Loader2, Home, Eye, EyeOff } from 'lucide-react'
import {
  getSummerStudentsForWeek,
  upsertSummerAttendanceRecord,
  removeSummerAttendanceRecord,
} from '@/app/actions/summerAttendance'
import type { SummerStudentRow, SummerDayData } from '@/app/actions/summerAttendance'
import type { SummerAttendanceStats } from '@/app/actions/adminAttendance'
import { StudentDetailSidebar } from '../components/StudentDetailSidebar'
import AdminSheet from '../_garden/AdminSheet'
import { SheetField, SheetSection } from '../_garden/sheetParts'
import { DataTable, type DataColumn } from '../_garden/table'
import { SearchField } from '../_garden/filters'
import { StatusPill, TINT_DOT, type Tint } from '../_garden/status'
import { PersonAvatar } from '../_garden/avatar'
import { useNotify } from '../_garden/feedback'
import { PillTabs } from '@/app/parent/_garden/tabs'
import { IconButton } from '@/app/parent/_garden/fields'
import { btnGhostSm } from '@/app/parent/_garden/ui'
import {
  ExcludeTagsFilter,
  ProgramEmpty,
  ProgramsShell,
  StudentGrid,
  StudentTile,
  TeacherTabs,
} from './programParts'

const CLASSROOM_LABELS: Record<string, string> = {
  prek_1st: 'Pre-K / 1st',
  '2nd_4th': '2nd – 4th',
}

const DAY_LABELS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri']
const MONTH_NAMES = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']

const SUMMER_WEEK1_MONDAY = new Date(2026, 4, 25)
const TOTAL_WEEKS = 12

// ── Types ─────────────────────────────────────────────────────────────────────

type StudentInfo = {
  id: string
  child_legal_name: string | null
  child_grade: string | null
  dob_month: string | null
  dob_day: string | null
  dob_year: string | null
  profile_image_url: string | null
  admin_tags: string[]
}

type TeacherGroup = {
  teacher: { id: string; full_name: string | null; role: string | null }
  classroom: string | null
  students: StudentInfo[]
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

type DropoffKid = {
  id: string
  name: string | null
  grade: string | null
  dob_year: string | null
}

type DropoffRow = {
  parent_id: string
  slot: string
  updated_at: string
  parent_name: string | null
  parent_email: string | null
  kids: DropoffKid[]
}

interface SummerProgramClientProps {
  teacherGroups: TeacherGroup[]
  totalStudentCount: number
  noTeacherStudents: StudentInfo[]
  fetchStudentDetail: (studentId: string) => Promise<FullStudent>
  initialWeekData: SummerDayData[]
  initialWeekNum: number
  stats: SummerAttendanceStats
  dropoffRows: DropoffRow[]
}

// ── Helpers ───────────────────────────────────────────────────────────────────

function weekNumToMonday(weekNum: number): string {
  const d = new Date(SUMMER_WEEK1_MONDAY)
  d.setDate(d.getDate() + (weekNum - 1) * 7)
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
}

function formatShortDate(dateStr: string): string {
  const [y, m, d] = dateStr.split('-').map(Number)
  const date = new Date(y, m - 1, d)
  return `${MONTH_NAMES[date.getMonth()]} ${d}`
}

function formatWeekRange(weekNum: number): string {
  const monday = weekNumToMonday(weekNum)
  const [y, m, d] = monday.split('-').map(Number)
  const fri = new Date(y, m - 1, d + 4)
  const monDate = new Date(y, m - 1, d)
  return `${MONTH_NAMES[monDate.getMonth()]} ${monDate.getDate()} – ${MONTH_NAMES[fri.getMonth()]} ${fri.getDate()}`
}

function getTodayStr(): string {
  const now = new Date()
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`
}

const DROPOFF_SLOTS: { value: string; label: string; tint: Tint }[] = [
  { value: '8:15', label: '8:15 – 8:30 AM', tint: 'sky' },
  { value: '8:30', label: '8:30 – 8:45 AM', tint: 'butter' },
  { value: '8:45', label: '8:45 – 9:00 AM', tint: 'mint' },
]

function dropoffSlotConfig(value: string) {
  return DROPOFF_SLOTS.find((s) => s.value === value) ?? DROPOFF_SLOTS[0]
}

function kidAge(dob_year: string | null): number | null {
  if (!dob_year) return null
  const year = parseInt(dob_year, 10)
  if (isNaN(year)) return null
  return new Date().getFullYear() - year
}

function formatUpdated(iso: string) {
  return new Date(iso).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })
}

function toSidebarStudent(student: StudentInfo): FullStudent {
  return {
    id: student.id,
    parent_id: '',
    child_legal_name: student.child_legal_name,
    dob_month: student.dob_month,
    dob_day: student.dob_day,
    dob_year: student.dob_year,
    special_interests: null,
    has_medical_conditions: null,
    medical_conditions_description: null,
    has_allergies: null,
    allergies_description: null,
    has_emergency_medications: null,
    emergency_medications_description: null,
    history_flags: null,
    history_explanation: null,
    needs_aide: null,
    needs_aide_description: null,
    learning_style: null,
    strengths_interests: null,
    current_challenges: null,
    dysregulation_response: null,
    regulation_strategies: null,
    activities_to_avoid: null,
    child_grade: student.child_grade,
  }
}

const TAB_LABELS: Record<'students' | 'attendance' | 'dropoffs', string> = {
  students: 'Students',
  attendance: 'Attendance',
  dropoffs: 'Drop-offs',
}

// ── Sub-components ────────────────────────────────────────────────────────────

function SlotBadge({ slot }: { slot: string }) {
  const cfg = dropoffSlotConfig(slot)
  return (
    <StatusPill tint={cfg.tint} size="xs" className="whitespace-nowrap">
      {cfg.label}
    </StatusPill>
  )
}

// ── Main Component ────────────────────────────────────────────────────────────

export function SummerProgramClient(props: SummerProgramClientProps) {
  const { totalStudentCount } = props
  return (
    <ProgramsShell
      title="Summer 2026"
      subtitle={`${totalStudentCount} student${totalStudentCount !== 1 ? 's' : ''} enrolled`}
    >
      <SummerProgramContent {...props} />
    </ProgramsShell>
  )
}

function SummerProgramContent({
  teacherGroups,
  noTeacherStudents,
  fetchStudentDetail,
  initialWeekData,
  initialWeekNum,
  stats,
  dropoffRows,
}: SummerProgramClientProps) {
  const notify = useNotify()

  // Tab state
  const [activeTab, setActiveTab] = useState<'students' | 'attendance' | 'dropoffs'>('students')

  // Students tab state
  const [activeTeacherId, setActiveTeacherId] = useState<string | null>(teacherGroups[0]?.teacher.id ?? null)
  const [selectedStudent, setSelectedStudent] = useState<StudentInfo | null>(null)
  const [studentDetail, setStudentDetail] = useState<FullStudent | null>(null)
  const [detailLoading, setDetailLoading] = useState(false)
  const [excludedTags, setExcludedTags] = useState<Set<string>>(new Set(["Don't Include"]))

  // Attendance tab state
  const [weekNum, setWeekNum] = useState(initialWeekNum)
  const [weekData, setWeekData] = useState<SummerDayData[]>(initialWeekData)
  const [viewMode, setViewMode] = useState<'week' | 'day'>('week')
  const [selectedDate, setSelectedDate] = useState<string | null>(null)
  const [loadingWeek, setLoadingWeek] = useState(false)
  const [savingIds, setSavingIds] = useState<Set<string>>(new Set())
  const [attendanceSearch, setAttendanceSearch] = useState('')
  const [showDontInclude, setShowDontInclude] = useState(false)

  // Drop-offs tab state
  const [dropoffSearch, setDropoffSearch] = useState('')
  const [selectedDropoff, setSelectedDropoff] = useState<DropoffRow | null>(null)
  // Keep the last drop-off on screen while its sheet animates closed.
  const [shownDropoff, setShownDropoff] = useState<DropoffRow | null>(null)
  if (selectedDropoff && selectedDropoff !== shownDropoff) setShownDropoff(selectedDropoff)

  // ── Students tab helpers ──────────────────────────────────────────────────

  const activeGroup = teacherGroups.find((g) => g.teacher.id === activeTeacherId)

  const handleStudentClick = async (student: StudentInfo) => {
    setSelectedStudent(student)
    setStudentDetail(null)
    setDetailLoading(true)
    try {
      const result = await fetchStudentDetail(student.id)
      setStudentDetail(result)
    } finally {
      setDetailLoading(false)
    }
  }

  const toggleExcludeTag = (tag: string) => {
    setExcludedTags((prev) => {
      const next = new Set(prev)
      next.has(tag) ? next.delete(tag) : next.add(tag)
      return next
    })
  }

  function filterStudents(students: StudentInfo[]) {
    if (excludedTags.size === 0) return students
    return students.filter((s) => !s.admin_tags.some((t) => excludedTags.has(t)))
  }

  const visibleActiveStudents = activeGroup ? filterStudents(activeGroup.students) : []
  const filteredNoTeacherStudents = filterStudents(noTeacherStudents)
  const allStudentsForProgram = [...teacherGroups.flatMap((g) => g.students), ...noTeacherStudents]
  const hasAnyTags = allStudentsForProgram.some((s) => s.admin_tags.length > 0)

  // ── Attendance tab helpers ────────────────────────────────────────────────

  function addSaving(id: string) {
    setSavingIds((prev) => new Set(prev).add(id))
  }

  function removeSaving(id: string) {
    setSavingIds((prev) => {
      const next = new Set(prev)
      next.delete(id)
      return next
    })
  }

  function updateWeekDataRecord(date: string, studentId: string, record: SummerStudentRow['record']) {
    setWeekData((prev) =>
      prev.map((day) => {
        if (day.date !== date) return day
        return {
          ...day,
          students: day.students.map((s) =>
            s.student_id !== studentId ? s : { ...s, record }
          ),
        }
      })
    )
  }

  async function handleToggle(studentId: string, date: string, row: SummerStudentRow) {
    addSaving(studentId)
    const name = row.name ?? 'Student'
    const retry = () => handleToggle(studentId, date, row)
    try {
      if (row.record) {
        const res = await removeSummerAttendanceRecord(row.record.id)
        updateWeekDataRecord(date, studentId, null)
        notify(res.ok ? {} : { error: "Couldn't remove attendance." }, {
          success: `Attendance removed · ${name}`,
          error: `Couldn't update attendance · ${name}`,
          retry,
        })
      } else {
        const record = await upsertSummerAttendanceRecord(studentId, date, row.hasEnrollment)
        updateWeekDataRecord(date, studentId, record)
        notify(record ? {} : { error: "Couldn't save attendance." }, {
          success: `Marked present · ${name}`,
          error: `Couldn't update attendance · ${name}`,
          retry,
        })
      }
    } catch {
      notify(null, { success: '', error: `Couldn't update attendance · ${name}`, retry })
    } finally {
      removeSaving(studentId)
    }
  }

  async function handleWeekChange(newWeekNum: number, includeDontInclude = showDontInclude) {
    if (newWeekNum < 1 || newWeekNum > TOTAL_WEEKS) return
    setLoadingWeek(true)
    setWeekNum(newWeekNum)
    setViewMode('week')
    setSelectedDate(null)
    const monday = weekNumToMonday(newWeekNum)
    const data = await getSummerStudentsForWeek(monday, includeDontInclude)
    setWeekData(data)
    setLoadingWeek(false)
  }

  useEffect(() => {
    handleWeekChange(weekNum, showDontInclude)
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [showDontInclude])

  function handleDrillDown(date: string) {
    setSelectedDate(date)
    setViewMode('day')
  }

  const dayDetail = viewMode === 'day' && selectedDate
    ? weekData.find((d) => d.date === selectedDate) ?? null
    : null

  const filteredDayStudents = dayDetail
    ? (attendanceSearch.trim()
        ? dayDetail.students.filter((s) =>
            s.name?.toLowerCase().includes(attendanceSearch.toLowerCase())
          )
        : dayDetail.students
      ).slice().sort((a, b) => {
        if (a.hasEnrollment !== b.hasEnrollment) return a.hasEnrollment ? -1 : 1
        return (a.name ?? '').localeCompare(b.name ?? '')
      })
    : []

  const totalExpectedThisWeek = new Set(
    weekData.flatMap((d) => d.students.filter((s) => s.hasEnrollment).map((s) => s.student_id))
  ).size

  const dayDetailExpected = dayDetail?.students.filter((s) => s.hasEnrollment).length ?? 0
  const dayDetailPresent = dayDetail?.students.filter((s) => s.record !== null).length ?? 0

  const todayStr = getTodayStr()

  // ── Render ────────────────────────────────────────────────────────────────

  const studentFromRow = (row: SummerStudentRow): StudentInfo => ({
    id: row.student_id,
    child_legal_name: row.name,
    child_grade: row.grade,
    dob_month: null,
    dob_day: null,
    dob_year: null,
    profile_image_url: row.profile_image_url,
    admin_tags: [],
  })

  const tile = (student: StudentInfo) => (
    <StudentTile
      key={student.id}
      id={student.id}
      name={student.child_legal_name}
      grade={student.child_grade}
      imageUrl={student.profile_image_url}
      tags={student.admin_tags}
      onClick={() => handleStudentClick(student)}
    />
  )

  const homeschoolMark = (size: string) => (
    <span title="Homeschool drop-in" className="shrink-0 text-[var(--sf-sage-deep)]">
      <Home className={size} aria-hidden="true" />
      <span className="sr-only">Homeschool drop-in</span>
    </span>
  )

  const attendanceToggle = (row: SummerStudentRow, date: string, shape: 'round' | 'square', labels: [string, string]) => {
    const isSaving = savingIds.has(row.student_id)
    const isChecked = row.record !== null
    if (isSaving) {
      return (
        <span className="flex h-11 w-11 items-center justify-center text-[var(--sf-sage-deep)]" role="status" aria-label="Saving…">
          <Loader2 className="h-5 w-5 animate-spin" aria-hidden="true" />
        </span>
      )
    }
    return (
      <button
        type="button"
        data-row-stop
        onClick={(e) => { e.stopPropagation(); handleToggle(row.student_id, date, row) }}
        aria-label={`${isChecked ? labels[0] : labels[1]} · ${row.name ?? 'student'}`}
        aria-pressed={isChecked}
        className="relative z-[1] flex h-11 w-11 shrink-0 cursor-pointer items-center justify-center rounded-full transition hover:bg-[var(--sf-mint)] focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-[var(--sf-sky)]"
      >
        <span
          className={`flex h-6 w-6 items-center justify-center border-2 ${shape === 'round' ? 'rounded-full' : 'rounded-[8px]'} ${
            isChecked ? 'border-[var(--sf-sage-deep)] bg-[var(--sf-sage-deep)] text-white' : 'border-[var(--sf-ink)]/25 bg-white'
          }`}
        >
          {isChecked && <Check className="h-3.5 w-3.5" strokeWidth={3} aria-hidden="true" />}
        </span>
      </button>
    )
  }

  const paidPill = (row: SummerStudentRow) =>
    row.hasEnrollment ? (
      <StatusPill tint="mint" size="xs">Paid</StatusPill>
    ) : (
      <span className="whitespace-nowrap rounded-full px-2.5 py-1 text-xs font-bold text-[var(--sf-soft)] ring-1 ring-[var(--sf-ink)]/10">
        Not paid
      </span>
    )

  const presentStatus = (row: SummerStudentRow) =>
    savingIds.has(row.student_id) ? (
      <span className="text-xs font-semibold text-[var(--sf-soft)]">Saving…</span>
    ) : row.record !== null ? (
      <StatusPill tint="mint" size="xs">Present</StatusPill>
    ) : (
      <span className="text-xs text-[var(--sf-soft)]">—</span>
    )

  const dayColumns: DataColumn<SummerStudentRow>[] = dayDetail
    ? [
        {
          key: 'student',
          label: 'Student',
          render: (row) => (
            <span className="flex min-w-0 items-center gap-3">
              <PersonAvatar id={row.student_id} name={row.name ?? '?'} src={row.profile_image_url} />
              <span className="min-w-0">
                <span className="flex min-w-0 items-center gap-1">
                  <span className="truncate font-bold">{row.name ?? '—'}</span>
                  {row.isHomeschool && homeschoolMark('h-3.5 w-3.5')}
                </span>
                {row.grade && <span className="block truncate text-xs font-semibold text-[var(--sf-soft)]">{row.grade}</span>}
              </span>
            </span>
          ),
        },
        { key: 'present', label: 'Present', width: '110px', render: (row) => attendanceToggle(row, dayDetail.date, 'square', ['Remove from attendance', 'Mark present']) },
        { key: 'status', label: 'Status', width: '120px', render: presentStatus },
        { key: 'paid', label: 'Paid', width: '120px', render: paidPill },
      ]
    : []

  const filteredDropoffs = dropoffRows.filter((r) => {
    const q = dropoffSearch.toLowerCase()
    return !q || r.parent_name?.toLowerCase().includes(q) || r.parent_email?.toLowerCase().includes(q)
  })

  const dropoffColumns: DataColumn<DropoffRow>[] = [
    {
      key: 'parent',
      label: 'Parent',
      render: (row) => (
        <span className="flex min-w-0 items-center gap-3">
          <PersonAvatar id={row.parent_id} name={row.parent_name ?? '?'} />
          <span className="min-w-0">
            <span className="block truncate font-bold">{row.parent_name ?? '—'}</span>
            <span className="block truncate text-xs font-semibold text-[var(--sf-soft)]">{row.parent_email ?? '—'}</span>
          </span>
        </span>
      ),
    },
    { key: 'slot', label: 'Drop-Off Slot', width: '170px', render: (row) => <SlotBadge slot={row.slot} /> },
    {
      key: 'kids',
      label: 'Children',
      width: '34%',
      render: (row) => (
        <span className="text-[var(--sf-soft)]">{row.kids.length > 0 ? row.kids.map((k) => k.name ?? 'Unknown').join(', ') : '—'}</span>
      ),
    },
  ]

  return (
    <>
      {/* Tab switcher */}
      <PillTabs
        label="Summer 2026 sections"
        value={activeTab}
        onChange={setActiveTab}
        options={(['students', 'attendance', 'dropoffs'] as const).map((tab) => ({ value: tab, label: TAB_LABELS[tab] }))}
      />

      <div role="tabpanel" className="flex min-w-0 flex-col gap-5">
        {/* ── Students Tab ───────────────────────────────────────────────── */}
        {activeTab === 'students' && (
          <>
            {hasAnyTags && (
              <ExcludeTagsFilter
                excluded={excludedTags}
                onToggle={toggleExcludeTag}
                onClear={() => setExcludedTags(new Set())}
              />
            )}

            {teacherGroups.length === 0 ? (
              <ProgramEmpty>No assignments for this program yet.</ProgramEmpty>
            ) : (
              <>
                {/* Teacher tab bar */}
                <TeacherTabs
                  value={activeTeacherId}
                  onChange={setActiveTeacherId}
                  options={[
                    ...teacherGroups.map((group) => ({
                      id: group.teacher.id,
                      name: group.teacher.full_name,
                      badge: group.classroom ? (CLASSROOM_LABELS[group.classroom] ?? group.classroom) : undefined,
                    })),
                    ...(filteredNoTeacherStudents.length > 0
                      ? [{ id: 'no_teacher', name: 'No Teacher', mark: '?', badge: filteredNoTeacherStudents.length }]
                      : []),
                  ]}
                />

                {/* Active teacher panel */}
                {activeTeacherId === 'no_teacher' ? (
                  filteredNoTeacherStudents.length > 0 ? (
                    <StudentGrid label="No Teacher">{filteredNoTeacherStudents.map(tile)}</StudentGrid>
                  ) : (
                    <p className="pl-1 text-sm font-semibold text-[var(--sf-soft)]">No students without a teacher</p>
                  )
                ) : activeGroup && (
                  visibleActiveStudents.length > 0 ? (
                    <StudentGrid label={activeGroup.teacher.full_name ?? undefined}>{visibleActiveStudents.map(tile)}</StudentGrid>
                  ) : (
                    <p className="pl-1 text-sm font-semibold text-[var(--sf-soft)]">No students assigned</p>
                  )
                )}
              </>
            )}
          </>
        )}

        {/* ── Attendance Tab ─────────────────────────────────────────────── */}
        {activeTab === 'attendance' && (
          <div className="flex min-w-0 flex-col gap-4">
            {/* Page header + nav bar */}
            <div className="flex flex-col gap-3 xl:flex-row xl:items-end xl:justify-between">
              <div>
                <h2 className="sf-display text-[28px] leading-none">Attendance</h2>
                <p className="mt-1.5 text-sm font-semibold text-[var(--sf-soft)]" aria-live="polite">
                  {viewMode === 'week'
                    ? `Week ${weekNum} of ${TOTAL_WEEKS} · ${totalExpectedThisWeek} student${totalExpectedThisWeek !== 1 ? 's' : ''}`
                    : `${dayDetailExpected} expected · ${dayDetailPresent} present`}
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                {viewMode === 'day' && selectedDate && (
                  <button
                    type="button"
                    onClick={() => { setViewMode('week'); setSelectedDate(null) }}
                    className={btnGhostSm}
                  >
                    ← Week overview
                  </button>
                )}

                <div className="w-full sm:w-56">
                  <SearchField
                    value={attendanceSearch}
                    onChange={setAttendanceSearch}
                    placeholder="Search students…"
                    label="Search students"
                  />
                </div>

                <button
                  type="button"
                  onClick={() => setShowDontInclude((v) => !v)}
                  aria-pressed={showDontInclude}
                  className={`inline-flex min-h-11 cursor-pointer items-center gap-1.5 rounded-full px-4 text-sm font-extrabold transition focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-[var(--sf-sky)] ${
                    showDontInclude
                      ? 'bg-[var(--sf-coral)]/25 text-[var(--sf-coral-deep)]'
                      : 'bg-white text-[var(--sf-soft)] shadow-[0_3px_0_0_rgba(43,42,38,0.06)] ring-1 ring-[var(--sf-ink)]/[0.08] hover:text-[var(--sf-ink)]'
                  }`}
                  title={showDontInclude ? 'Click to hide "Don\'t Include" students' : 'Click to show "Don\'t Include" students'}
                >
                  {showDontInclude
                    ? <Eye className="h-4 w-4 shrink-0" aria-hidden="true" />
                    : <EyeOff className="h-4 w-4 shrink-0" aria-hidden="true" />
                  }
                  {showDontInclude ? 'Showing all' : "Don't Include hidden"}
                </button>

                <div className="flex items-center gap-0.5 rounded-full bg-white px-0.5 shadow-[0_3px_0_0_rgba(43,42,38,0.06)] ring-1 ring-[var(--sf-ink)]/[0.08]">
                  <IconButton
                    label="Previous week"
                    onClick={() => handleWeekChange(weekNum - 1)}
                    disabled={loadingWeek || weekNum <= 1}
                  >
                    <ChevronLeft className="h-4 w-4" aria-hidden="true" />
                  </IconButton>
                  <span className="min-w-[150px] px-1 text-center text-sm font-extrabold" aria-live="polite">
                    Week {weekNum} — {formatWeekRange(weekNum)}
                  </span>
                  <IconButton
                    label="Next week"
                    onClick={() => handleWeekChange(weekNum + 1)}
                    disabled={loadingWeek || weekNum >= TOTAL_WEEKS}
                  >
                    <ChevronRight className="h-4 w-4" aria-hidden="true" />
                  </IconButton>
                </div>
              </div>
            </div>

            {/* Week view: 5 day columns (a swipeable rail below xl) */}
            {viewMode === 'week' && (
              <div className="-mx-4 snap-x snap-mandatory overflow-x-auto px-4 pb-2 sm:mx-0 sm:px-0" aria-busy={loadingWeek || undefined}>
                <div className="grid auto-cols-[85%] grid-flow-col gap-3 sm:auto-cols-[46%] lg:auto-cols-[32%] xl:grid-flow-row xl:grid-cols-5">
                  {loadingWeek
                    ? DAY_LABELS.map((label) => (
                        <div key={label} className="snap-start rounded-[22px] bg-white p-4 ring-1 ring-[var(--sf-ink)]/[0.06]">
                          <div className="mb-1 h-5 w-12 animate-pulse rounded-full bg-[var(--sf-ink)]/[0.08]" />
                          <div className="mb-3 h-3 w-16 animate-pulse rounded-full bg-[var(--sf-ink)]/[0.06]" />
                          <div className="space-y-3">
                            {[1, 2, 3, 4].map((i) => (
                              <div key={i} className="h-9 animate-pulse rounded-[14px] bg-[var(--sf-ink)]/[0.06]" />
                            ))}
                          </div>
                        </div>
                      ))
                    : weekData.map((day, colIdx) => {
                        const filtered = (attendanceSearch.trim()
                          ? day.students.filter((s) =>
                              s.name?.toLowerCase().includes(attendanceSearch.toLowerCase())
                            )
                          : day.students
                        ).slice().sort((a, b) => {
                          if (a.hasEnrollment !== b.hasEnrollment) return a.hasEnrollment ? -1 : 1
                          return (a.name ?? '').localeCompare(b.name ?? '')
                        })
                        const expectedCount = day.students.filter((s) => s.hasEnrollment).length
                        const presentCount = day.students.filter((s) => s.record !== null).length
                        const isToday = day.date === todayStr

                        return (
                          <section
                            key={day.date}
                            aria-label={`${DAY_LABELS[colIdx]} ${formatShortDate(day.date)}`}
                            className={`flex min-w-0 snap-start flex-col overflow-hidden rounded-[22px] bg-white shadow-[0_3px_0_0_rgba(43,42,38,0.06)] ring-1 ${
                              isToday ? 'ring-2 ring-[var(--sf-sage)]' : 'ring-[var(--sf-ink)]/[0.06]'
                            }`}
                          >
                            {/* Day column header */}
                            <div className="border-b border-[var(--sf-ink)]/[0.06] px-4 pb-3 pt-4">
                              <div className="mb-0.5 flex items-center gap-1.5">
                                <h3 className="text-sm font-extrabold">{DAY_LABELS[colIdx]}</h3>
                                {isToday && (
                                  <span className="rounded-full bg-[var(--sf-mint)] px-2 py-0.5 text-[11px] font-bold text-[var(--sf-sage-deep)]">
                                    Today
                                  </span>
                                )}
                              </div>
                              <p className="text-xs font-semibold text-[var(--sf-soft)]">{formatShortDate(day.date)}</p>
                              <p className="mt-1.5 text-xs text-[var(--sf-soft)]">
                                <span>{expectedCount} expected</span>
                                {' · '}
                                <span className={presentCount > 0 ? 'font-extrabold text-[var(--sf-sage-deep)]' : ''}>
                                  {presentCount} present
                                </span>
                              </p>
                            </div>

                            {/* Student list */}
                            <ul className="divide-y divide-[var(--sf-ink)]/[0.06]">
                              {filtered.length === 0 && (
                                <li className="px-3 py-6 text-center text-xs font-semibold text-[var(--sf-soft)]">
                                  {attendanceSearch.trim() ? 'No match' : 'No students'}
                                </li>
                              )}
                              {filtered.map((row) => (
                                <li
                                  key={row.student_id}
                                  className={`relative flex items-center gap-2 py-1 pl-3 pr-1 transition hover:bg-[var(--sf-cream)] ${row.hasEnrollment ? 'bg-[var(--sf-mint)]/25' : ''}`}
                                >
                                  <PersonAvatar id={row.student_id} name={row.name ?? '?'} src={row.profile_image_url} />
                                  <button
                                    type="button"
                                    onClick={() => handleStudentClick(studentFromRow(row))}
                                    className="min-w-0 flex-1 cursor-pointer text-left after:absolute after:inset-0 after:content-[''] focus-visible:outline-none focus-visible:after:ring-4 focus-visible:after:ring-inset focus-visible:after:ring-[var(--sf-sky)]"
                                  >
                                    <span className="flex min-w-0 items-center gap-1">
                                      <span className="truncate text-[13px] font-bold">{row.name ?? '—'}</span>
                                      {row.isHomeschool && homeschoolMark('h-3 w-3')}
                                    </span>
                                    {row.hasEnrollment ? (
                                      <span className="text-[11px] font-extrabold text-[var(--sf-sage-deep)]">Paid</span>
                                    ) : (
                                      <span className="text-[11px] text-[var(--sf-soft)]">Unpaid</span>
                                    )}
                                  </button>
                                  {attendanceToggle(row, day.date, 'round', ['Remove attendance', 'Mark present'])}
                                </li>
                              ))}
                            </ul>

                            {/* Drill-down link */}
                            <button
                              type="button"
                              onClick={() => handleDrillDown(day.date)}
                              className="mt-auto min-h-11 cursor-pointer border-t border-[var(--sf-ink)]/[0.06] px-4 text-left text-xs font-extrabold text-[var(--sf-sage-deep)] transition hover:bg-[var(--sf-cream)] focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-inset focus-visible:ring-[var(--sf-sky)]"
                            >
                              View full day →
                            </button>
                          </section>
                        )
                      })}
                </div>
              </div>
            )}

            {/* Day detail view */}
            {viewMode === 'day' && dayDetail && (
              filteredDayStudents.length === 0 ? (
                <ProgramEmpty>
                  {attendanceSearch.trim() ? `No students match "${attendanceSearch}".` : 'No students enrolled for this day.'}
                </ProgramEmpty>
              ) : (
                <DataTable
                  caption={`Attendance · ${formatShortDate(dayDetail.date)}`}
                  columns={dayColumns}
                  rows={filteredDayStudents}
                  rowKey={(row) => row.student_id}
                  rowLabel={(row) => `Open student · ${row.name ?? '—'}`}
                  onRowClick={(row) => handleStudentClick(studentFromRow(row))}
                  rowTone={(row) => (row.hasEnrollment ? 'bg-[var(--sf-mint)]/25' : undefined)}
                  renderCard={(row) => (
                    <span className="flex min-w-0 items-center gap-3">
                      <PersonAvatar id={row.student_id} name={row.name ?? '?'} src={row.profile_image_url} />
                      <span className="min-w-0 flex-1">
                        <span className="flex min-w-0 items-center gap-1">
                          <span className="truncate text-[15px] font-extrabold">{row.name ?? '—'}</span>
                          {row.isHomeschool && homeschoolMark('h-3.5 w-3.5')}
                        </span>
                        <span className="mt-1 flex flex-wrap items-center gap-1.5">
                          {presentStatus(row)}
                          {paidPill(row)}
                        </span>
                      </span>
                      {attendanceToggle(row, dayDetail.date, 'square', ['Remove from attendance', 'Mark present'])}
                    </span>
                  )}
                />
              )
            )}
          </div>
        )}

        {/* ── Drop-offs Tab ──────────────────────────────────────────────── */}
        {activeTab === 'dropoffs' && (
          <div className="flex flex-col gap-5">
            {/* Slot summary cards */}
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
              {DROPOFF_SLOTS.map(({ value, label, tint }) => {
                const slotRows = dropoffRows.filter((r) => r.slot === value)
                return (
                  <div
                    key={value}
                    className="flex flex-col gap-1 rounded-[22px] bg-white p-4 shadow-[0_3px_0_0_rgba(43,42,38,0.06)] ring-1 ring-[var(--sf-ink)]/[0.06]"
                  >
                    <p className="flex items-center gap-1.5 text-xs font-extrabold text-[var(--sf-soft)]">
                      <span className={`h-2 w-2 rounded-full ${TINT_DOT[tint]}`} aria-hidden="true" />
                      {label}
                    </p>
                    <p className="sf-display text-3xl leading-none tabular-nums">{slotRows.length}</p>
                    <p className="line-clamp-2 text-xs leading-relaxed text-[var(--sf-soft)]">
                      {slotRows.length === 0
                        ? 'No families yet'
                        : slotRows.map((r) => r.parent_name ?? 'Unknown').join(', ')}
                    </p>
                  </div>
                )
              })}
            </div>

            {/* Search */}
            <div className="w-full sm:max-w-sm">
              <SearchField value={dropoffSearch} onChange={setDropoffSearch} placeholder="Search families…" label="Search families" />
            </div>

            {/* Table */}
            {filteredDropoffs.length === 0 ? (
              <ProgramEmpty>No drop-off submissions found.</ProgramEmpty>
            ) : (
              <DataTable
                caption="Drop-off submissions"
                columns={dropoffColumns}
                rows={filteredDropoffs}
                rowKey={(row) => row.parent_id}
                rowLabel={(row) => `Open drop-off · ${row.parent_name ?? '—'}`}
                onRowClick={(row) => setSelectedDropoff(row)}
                activeKey={selectedDropoff?.parent_id ?? null}
                renderCard={(row) => (
                  <span className="flex min-w-0 flex-col gap-2">
                    <span className="flex min-w-0 items-center gap-3">
                      <PersonAvatar id={row.parent_id} name={row.parent_name ?? '?'} />
                      <span className="min-w-0">
                        <span className="block truncate text-[15px] font-extrabold">{row.parent_name ?? '—'}</span>
                        <span className="block truncate text-sm font-semibold text-[var(--sf-soft)]">{row.parent_email ?? '—'}</span>
                      </span>
                    </span>
                    <span className="flex flex-wrap items-center gap-2">
                      <SlotBadge slot={row.slot} />
                      {row.kids.length > 0 && (
                        <span className="text-xs font-semibold text-[var(--sf-soft)]">{row.kids.map((k) => k.name ?? 'Unknown').join(', ')}</span>
                      )}
                    </span>
                  </span>
                )}
              />
            )}

            {/* Detail sheet */}
            <AdminSheet
              isOpen={!!selectedDropoff}
              onClose={() => setSelectedDropoff(null)}
              title={shownDropoff?.parent_name ?? 'Parent'}
              icon="🚗"
              note={shownDropoff?.parent_email ?? undefined}
            >
              {shownDropoff && (
                <div className="flex flex-col gap-3">
                  <SheetSection title="Parent">
                    <div className="flex flex-col gap-3">
                      <div className="flex min-w-0 items-center gap-3">
                        <PersonAvatar id={shownDropoff.parent_id} name={shownDropoff.parent_name ?? '?'} />
                        <div className="min-w-0">
                          <p className="truncate text-[15px] font-extrabold">{shownDropoff.parent_name ?? '—'}</p>
                          <p className="truncate text-sm font-semibold text-[var(--sf-soft)]">{shownDropoff.parent_email ?? '—'}</p>
                        </div>
                      </div>
                      <div className="flex min-w-0 flex-col items-start gap-1">
                        <span className="text-xs font-bold text-[var(--sf-soft)]">Drop-Off Slot</span>
                        <SlotBadge slot={shownDropoff.slot} />
                      </div>
                      <SheetField label="Submitted" value={formatUpdated(shownDropoff.updated_at)} />
                    </div>
                  </SheetSection>

                  <SheetSection title={`Children (${shownDropoff.kids.length})`}>
                    {shownDropoff.kids.length === 0 ? (
                      <p className="text-sm text-[var(--sf-soft)]">No children on record.</p>
                    ) : (
                      <ul className="flex flex-col gap-2">
                        {shownDropoff.kids.map((k) => {
                          const age = kidAge(k.dob_year)
                          return (
                            <li key={k.id} className="flex items-center gap-3 rounded-[16px] bg-[var(--sf-cream)] p-3">
                              <PersonAvatar id={k.id} name={k.name ?? '?'} />
                              <div className="min-w-0">
                                <p className="truncate text-sm font-extrabold">{k.name ?? 'Unknown'}</p>
                                <p className="flex flex-wrap items-center gap-x-3 text-xs font-semibold text-[var(--sf-soft)]">
                                  {k.grade && <span>Grade {k.grade}</span>}
                                  {age !== null && <span>{age} years old</span>}
                                </p>
                              </div>
                            </li>
                          )
                        })}
                      </ul>
                    )}
                  </SheetSection>
                </div>
              )}
            </AdminSheet>
          </div>
        )}
      </div>

      <StudentDetailSidebar
        key={(studentDetail ?? selectedStudent)?.id ?? 'none'}
        student={studentDetail ?? (selectedStudent ? toSidebarStudent(selectedStudent) : null)}
        loading={detailLoading}
        onClose={() => { setSelectedStudent(null); setStudentDetail(null) }}
      />
    </>
  )
}
