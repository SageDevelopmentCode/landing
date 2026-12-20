'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { StudentDetailSidebar } from '../components/StudentDetailSidebar'
import { TeacherAssignSidebar } from '../components/TeacherAssignSidebar'
import { DataTable, type DataColumn } from '../_garden/table'
import { FilterBar, FilterChips, SearchField } from '../_garden/filters'
import { PersonAvatar } from '../_garden/avatar'
import { PROGRAM_TINT, StatusPill, TagChip, tagTint, tintFor } from '../_garden/status'
import { EmptyState } from '@/app/parent/_garden/states'
import { btnGhostSm } from '@/app/parent/_garden/ui'
import { useToast } from '@/app/_garden/toast'
import type { TeacherAssignment } from '../../actions/teacherAssignments'

type Student = {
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
  profile_image_url?: string | null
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

interface StudentsClientProps {
  students: Student[]
  fetchStudentDetail: (studentId: string) => Promise<Student>
  assignmentsByStudentId: Record<string, TeacherAssignment[]>
  tagsByStudentId?: Record<string, string[]>
  programByStudentId?: Record<string, { program: string | null; drop_in_program: string | null }>
}

const HIDE_TAG = "Don't Include"

const dash = <span className="text-[var(--sf-soft)]/70">—</span>

function formatDob(s: Student): string {
  return s.dob_month && s.dob_day && s.dob_year ? `${s.dob_month}/${s.dob_day}/${s.dob_year}` : '—'
}

function ProgramCell({ p }: { p?: { program: string | null; drop_in_program: string | null } }) {
  if (!p?.program) return dash
  return (
    <span className="flex min-w-0 flex-col items-start gap-0.5">
      <StatusPill tint={tintFor(PROGRAM_TINT, p.program)} size="xs">{formatProgram(p.program)}</StatusPill>
      {p.program === 'homeschool_drop_in' && p.drop_in_program && (
        <span className="truncate text-[11px] font-bold text-[var(--sf-soft)]">{formatProgram(p.drop_in_program)}</span>
      )}
    </span>
  )
}

function TeacherCell({ assignments, onOpen }: { assignments?: TeacherAssignment[]; onOpen: () => void }) {
  if ((assignments?.length ?? 0) > 0) {
    const first = assignments![0]?.teacher_name ?? '—'
    const remaining = assignments!.length - 1
    return (
      <button
        type="button"
        onClick={onOpen}
        className="max-w-full truncate rounded-full text-left text-sm font-extrabold text-[var(--sf-sage-deep)] underline decoration-[var(--sf-sage)]/50 underline-offset-4 transition hover:decoration-[var(--sf-sage-deep)] focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-[var(--sf-sky)] cursor-pointer"
      >
        {remaining > 0 ? `${first} +${remaining} more` : first}
      </button>
    )
  }
  return (
    <button type="button" onClick={onOpen} className={`${btnGhostSm} !min-h-9 whitespace-nowrap !px-3 !text-xs`}>
      Assign teacher(s)
    </button>
  )
}

function Tags({ tags }: { tags: string[] }) {
  if (tags.length === 0) return dash
  return (
    <span className="flex flex-wrap gap-1">
      {tags.map((tag) => (
        <TagChip key={tag} tag={tag} size="xs" />
      ))}
    </span>
  )
}

export function StudentsClient({ students: initialStudents, fetchStudentDetail, assignmentsByStudentId, tagsByStudentId = {}, programByStudentId = {} }: StudentsClientProps) {
  const router = useRouter()
  const [students, setStudents] = useState<Student[]>(initialStudents)
  const [searchQuery, setSearchQuery] = useState('')
  const [activeTagFilter, setActiveTagFilter] = useState<string | null>("Don't Include")
  const [selectedStudent, setSelectedStudent] = useState<Student | null>(null)
  const [studentDetail, setStudentDetail] = useState<Student | null>(null)
  const [detailLoading, setDetailLoading] = useState(false)
  const [assignStudent, setAssignStudent] = useState<Student | null>(null)

  const allTags = [...new Set(Object.values(tagsByStudentId).flat())].sort()

  const toast = useToast()

  const handleRowClick = async (student: Student) => {
    setSelectedStudent(student)
    setStudentDetail(null)
    setDetailLoading(true)
    try {
      const result = await fetchStudentDetail(student.id)
      setStudentDetail(result)
    } catch {
      toast.show({
        tone: 'error',
        title: `Couldn't load ${student.child_legal_name ?? 'this student'}`,
        message: 'Please check your connection and try again.',
        action: { label: 'Try again', onClick: () => void handleRowClick(student) },
      })
    } finally {
      setDetailLoading(false)
    }
  }

  const handleClose = () => {
    setSelectedStudent(null)
    setStudentDetail(null)
  }

  const handleStudentDeleted = (id: string) => {
    setStudents((prev) => prev.filter((s) => s.id !== id))
  }

  const handleAssigned = () => {
    router.refresh()
  }

  const filteredStudents = students.filter((s) => {
    if (searchQuery) {
      const q = searchQuery.toLowerCase()
      const matchesSearch =
        s.child_legal_name?.toLowerCase().includes(q) ||
        s.child_grade?.toLowerCase().includes(q) ||
        s.parent_name?.toLowerCase().includes(q)
      if (!matchesSearch) return false
    }
    if (activeTagFilter) {
      const tags = tagsByStudentId[s.id] ?? []
      if (activeTagFilter === "Don't Include") {
        if (tags.includes(activeTagFilter)) return false
      } else if (!tags.includes(activeTagFilter)) return false
    }
    return true
  })

  const columns: DataColumn<Student>[] = [
    {
      key: 'name',
      label: 'Name',
      width: '20%',
      render: (st) => (
        <span className="flex min-w-0 items-center gap-2.5">
          <PersonAvatar id={st.id} name={st.child_legal_name} src={st.profile_image_url} />
          <span className="truncate font-extrabold">{st.child_legal_name ?? '—'}</span>
        </span>
      ),
    },
    { key: 'grade', label: 'Grade', width: '7%', render: (st) => st.child_grade ?? dash },
    { key: 'program', label: 'Program', width: '16%', render: (st) => <ProgramCell p={programByStudentId[st.id]} /> },
    { key: 'dob', label: 'DOB', width: '10%', render: (st) => <span className="tabular-nums">{formatDob(st)}</span> },
    { key: 'parent', label: 'Parent', render: (st) => <span className="block truncate">{st.parent_name ?? '—'}</span> },
    {
      key: 'teacher',
      label: 'Teacher',
      width: '14%',
      render: (st) => (
        <span data-row-stop className="block min-w-0">
          <TeacherCell assignments={assignmentsByStudentId[st.id]} onOpen={() => setAssignStudent(st)} />
        </span>
      ),
    },
    { key: 'tags', label: 'Tags', width: '14%', render: (st) => <Tags tags={tagsByStudentId[st.id] ?? []} /> },
  ]

  const otherTags = allTags.filter((t) => t !== HIDE_TAG)
  const toggleTag = (tag: string) => setActiveTagFilter(activeTagFilter === tag ? null : tag)

  return (
    <>
      <FilterBar
        search={
          <SearchField value={searchQuery} onChange={setSearchQuery} placeholder="Search..." label="Search students" />
        }
        activeCount={activeTagFilter ? 1 : 0}
        resultCount={filteredStudents.length}
        resultNoun={filteredStudents.length === 1 ? 'student' : 'students'}
        onClear={() => setActiveTagFilter(null)}
      >
        {allTags.includes(HIDE_TAG) && (
          <FilterChips
            label="Hide"
            variant="exclude"
            options={[{ value: HIDE_TAG, label: HIDE_TAG }]}
            isActive={(v) => activeTagFilter === v}
            onToggle={toggleTag}
          />
        )}
        {otherTags.length > 0 && (
          <FilterChips
            label="Tag"
            options={otherTags.map((tag) => ({ value: tag, label: tag, tint: tagTint(tag) }))}
            isActive={(v) => activeTagFilter === v}
            onToggle={toggleTag}
          />
        )}
      </FilterBar>

      {filteredStudents.length === 0 ? (
        <EmptyState emoji="🧒" title="No students found." />
      ) : (
        <DataTable
          caption="Students"
          columns={columns}
          rows={filteredStudents}
          rowKey={(st) => st.id}
          rowLabel={(st) => `Open ${st.child_legal_name ?? 'student'}`}
          onRowClick={handleRowClick}
          activeKey={selectedStudent?.id ?? null}
          cardsBelow="lg"
          renderCard={(st) => {
            const tags = tagsByStudentId[st.id] ?? []
            const meta = [st.child_grade ?? null, formatDob(st) !== '—' ? formatDob(st) : null]
              .filter(Boolean)
              .join(' · ')
            return (
              <span className="flex min-w-0 flex-col gap-2">
                <span className="flex min-w-0 items-center gap-3">
                  <PersonAvatar id={st.id} name={st.child_legal_name} src={st.profile_image_url} size="md" />
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-[15px] font-extrabold">{st.child_legal_name ?? '—'}</span>
                    {meta && <span className="block truncate text-sm font-semibold text-[var(--sf-soft)]">{meta}</span>}
                    {st.parent_name && (
                      <span className="block truncate text-xs font-bold text-[var(--sf-soft)]/80">👤 {st.parent_name}</span>
                    )}
                  </span>
                </span>
                <span className="flex flex-wrap items-center gap-1.5">
                  <ProgramCell p={programByStudentId[st.id]} />
                  {tags.map((tag) => (
                    <TagChip key={tag} tag={tag} size="xs" />
                  ))}
                </span>
                <span data-row-stop className="self-start">
                  <TeacherCell assignments={assignmentsByStudentId[st.id]} onOpen={() => setAssignStudent(st)} />
                </span>
              </span>
            )
          }}
        />
      )}

      <StudentDetailSidebar
        key={`student-${(studentDetail ?? selectedStudent)?.id ?? 'none'}`}
        student={studentDetail ?? selectedStudent}
        loading={detailLoading}
        onClose={handleClose}
        onStudentDeleted={handleStudentDeleted}
      />

      <TeacherAssignSidebar
        key={`assign-${assignStudent?.id ?? 'none'}`}
        student={assignStudent}
        onClose={() => setAssignStudent(null)}
        onAssigned={handleAssigned}
      />
    </>
  )
}
