'use client'

import { useState, useEffect } from 'react'
import { StudentDetailSidebar } from '../components/StudentDetailSidebar'
import {
  ExcludeTagsFilter,
  PROGRAM_LABELS,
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

interface ProgramClientProps {
  teacherGroups: TeacherGroup[]
  program: string
  totalStudentCount: number
  unassignedStudents?: StudentInfo[]
  fetchStudentDetail: (studentId: string) => Promise<FullStudent>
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

export function ProgramClient({
  teacherGroups,
  program,
  totalStudentCount,
  unassignedStudents,
  fetchStudentDetail,
}: ProgramClientProps) {
  const programLabel = PROGRAM_LABELS[program] ?? program

  const [activeTeacherId, setActiveTeacherId] = useState<string | null>(
    teacherGroups[0]?.teacher.id ?? null
  )
  const [selectedStudent, setSelectedStudent] = useState<StudentInfo | null>(null)
  const [studentDetail, setStudentDetail] = useState<FullStudent | null>(null)
  const [detailLoading, setDetailLoading] = useState(false)
  const [excludedTags, setExcludedTags] = useState<Set<string>>(new Set(["Don't Include"]))

  useEffect(() => {
    setActiveTeacherId(teacherGroups[0]?.teacher.id ?? null)
  }, [program])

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

  const visibleUnassigned = unassignedStudents ? filterStudents(unassignedStudents) : undefined
  const visibleActiveStudents = activeGroup ? filterStudents(activeGroup.students) : []

  const allStudentsForProgram = unassignedStudents
    ? unassignedStudents
    : teacherGroups.flatMap((g) => g.students)
  const hasAnyTags = allStudentsForProgram.some((s) => s.admin_tags.length > 0)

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

  return (
    <ProgramsShell
      title={programLabel}
      subtitle={`${totalStudentCount} student${totalStudentCount !== 1 ? 's' : ''} enrolled`}
    >
      {/* Tag exclusion filter — only shown when students have tags */}
      {hasAnyTags && (
        <ExcludeTagsFilter
          excluded={excludedTags}
          onToggle={toggleExcludeTag}
          onClear={() => setExcludedTags(new Set())}
        />
      )}

      {visibleUnassigned && visibleUnassigned.length > 0 ? (
        <StudentGrid label="Students">{visibleUnassigned.map(tile)}</StudentGrid>
      ) : visibleUnassigned && visibleUnassigned.length === 0 && unassignedStudents && unassignedStudents.length > 0 ? (
        <ProgramEmpty>All students are hidden by the current tag filter.</ProgramEmpty>
      ) : teacherGroups.length === 0 ? (
        <ProgramEmpty>No assignments for this program yet.</ProgramEmpty>
      ) : (
        <>
          {/* Teacher tab bar */}
          <TeacherTabs
            value={activeTeacherId}
            onChange={setActiveTeacherId}
            options={teacherGroups.map((group) => ({
              id: group.teacher.id,
              name: group.teacher.full_name,
              badge: group.classroom ? (CLASSROOM_LABELS[group.classroom] ?? group.classroom) : undefined,
            }))}
          />

          {/* Active teacher panel */}
          {activeGroup && (
            visibleActiveStudents.length > 0 ? (
              <StudentGrid label={activeGroup.teacher.full_name ?? undefined}>{visibleActiveStudents.map(tile)}</StudentGrid>
            ) : (
              <p className="pl-1 text-sm font-semibold text-[var(--sf-soft)]">No students assigned</p>
            )
          )}
        </>
      )}

      <StudentDetailSidebar
        key={(studentDetail ?? selectedStudent)?.id ?? 'none'}
        student={studentDetail ?? (selectedStudent ? toSidebarStudent(selectedStudent) : null)}
        loading={detailLoading}
        onClose={() => { setSelectedStudent(null); setStudentDetail(null) }}
      />
    </ProgramsShell>
  )
}
