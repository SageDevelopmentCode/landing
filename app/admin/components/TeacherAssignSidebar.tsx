"use client";
import { useState, useEffect } from "react";
import AdminSheet from "../_garden/AdminSheet";
import { SheetSection } from "../_garden/sheetParts";
import { PersonAvatar } from "../_garden/avatar";
import { useNotify } from "../_garden/feedback";
import { Skeleton } from "@/app/parent/_garden/states";
import { CheckIcon, Spinner, btnGhostSm, btnSageSm } from "@/app/parent/_garden/ui";
import {
  getStudentAssignments,
  getTeachersForAssignment,
  assignTeacher,
  removeAssignment,
  type TeacherAssignment,
} from "../../actions/teacherAssignments";

type TeacherOption = {
  id: string;
  full_name: string | null;
  role: string | null;
};

const PROGRAM_LABELS: Record<string, string> = {
  summer_26: "Summer 2026",
  school_year_26_27: "School Year 2026–2027",
  homeschool_drop_in: "Homeschool Drop-In",
};
const CLASSROOM_LABELS: Record<string, string> = {
  prek_1st: "Pre-K – 1st",
  "2nd_4th": "2nd – 4th",
};

/** Single-choice pill (program / classroom). */
function ChoicePill({
  selected,
  disabled,
  onClick,
  children,
}: {
  selected: boolean;
  disabled?: boolean;
  onClick: () => void;
  children: React.ReactNode;
}) {
  return (
    <button
      type="button"
      aria-pressed={selected}
      disabled={disabled}
      onClick={onClick}
      className={`inline-flex min-h-10 items-center gap-1.5 rounded-full px-4 text-sm font-extrabold transition focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-[var(--sf-sky)] disabled:cursor-not-allowed disabled:opacity-40 cursor-pointer ${
        selected
          ? "bg-[var(--sf-mint)] text-[var(--sf-sage-deep)] ring-2 ring-[var(--sf-sage)]"
          : "bg-white text-[var(--sf-ink)] ring-1 ring-[var(--sf-ink)]/10 hover:bg-[var(--sf-cream)]"
      }`}
    >
      {selected ? <CheckIcon className="h-3.5 w-3.5" /> : null}
      {children}
    </button>
  );
}

const groupLabel = "mb-2 text-xs font-extrabold text-[var(--sf-soft)]";

interface TeacherAssignSidebarProps {
  student: { id: string; child_legal_name: string | null; child_grade: string | null } | null;
  onClose: () => void;
  onAssigned?: () => void;
}

export function TeacherAssignSidebar({
  student,
  onClose,
  onAssigned,
}: TeacherAssignSidebarProps) {
  const [assignments, setAssignments] = useState<TeacherAssignment[]>([]);
  const [assignmentsLoading, setAssignmentsLoading] = useState(!!student?.id);
  const [showAssignForm, setShowAssignForm] = useState(false);
  const [teachers, setTeachers] = useState<TeacherOption[]>([]);
  const [teachersLoading, setTeachersLoading] = useState(false);
  const [selectedTeacherIds, setSelectedTeacherIds] = useState<Set<string>>(
    new Set(),
  );
  const [selectedProgram, setSelectedProgram] = useState<string>("");
  const [selectedClassroom, setSelectedClassroom] = useState<string>("");
  const [assignSaving, setAssignSaving] = useState(false);
  const [assignError, setAssignError] = useState<string | null>(null);
  const [editingAssignment, setEditingAssignment] =
    useState<TeacherAssignment | null>(null);
  const [removingId, setRemovingId] = useState<string | null>(null);
  const notify = useNotify();
  const who = student?.child_legal_name ?? "this student";

  useEffect(() => {
    if (!student?.id) return

    let cancelled = false
    getStudentAssignments(student.id).then((data) => {
      if (cancelled) return
      setAssignments(data)
      setAssignmentsLoading(false)
      if (data.length === 0) {
        setShowAssignForm(true)
        setSelectedTeacherIds(new Set())
        setSelectedProgram("")
        setSelectedClassroom("")
        setAssignError(null)
        setTeachersLoading(true)
        getTeachersForAssignment().then((t) => {
          if (cancelled) return
          setTeachers(t)
          setTeachersLoading(false)
        })
      }
    })
    return () => { cancelled = true }
  }, [student?.id])

  const handleShowAssignForm = async (editTarget?: TeacherAssignment) => {
    setShowAssignForm(true);
    setAssignError(null);
    if (editTarget) {
      setEditingAssignment(editTarget);
      setSelectedTeacherIds(new Set([editTarget.teacher_id]));
      setSelectedProgram(editTarget.program);
      setSelectedClassroom(editTarget.classroom ?? "");
    } else {
      setEditingAssignment(null);
      setSelectedTeacherIds(new Set());
      setSelectedProgram("");
      setSelectedClassroom("");
    }
    setTeachersLoading(true);
    const list = await getTeachersForAssignment();
    setTeachers(list);
    setTeachersLoading(false);
  };

  const handleSaveAssignment = async () => {
    if (
      !student ||
      selectedTeacherIds.size === 0 ||
      !selectedProgram ||
      !selectedClassroom
    )
      return;
    setAssignSaving(true);
    setAssignError(null);
    if (editingAssignment) {
      const removed = await removeAssignment(editingAssignment.id);
      if (removed.error) {
        setAssignError(removed.error);
        setAssignSaving(false);
        notify({ error: removed.error }, {
          success: "",
          error: `Couldn't save teachers · ${who}`,
          retry: () => void handleSaveAssignment(),
        });
        return;
      }
      setEditingAssignment(null);
    }
    for (const teacherId of selectedTeacherIds) {
      const isDuplicate = assignments.some(
        (a) =>
          a.teacher_id === teacherId &&
          a.program === selectedProgram &&
          a.id !== editingAssignment?.id,
      );
      if (isDuplicate) continue;

      const result = await assignTeacher({
        teacherId,
        studentId: student.id,
        program: selectedProgram,
        classroom: selectedClassroom || null,
      });
      if (result.error) {
        setAssignError(result.error);
        setAssignSaving(false);
        notify(result, {
          success: "",
          error: `Couldn't save teachers · ${who}`,
          retry: () => void handleSaveAssignment(),
        });
        return;
      }
    }
    setAssignSaving(false);
    notify({ success: true }, { success: `Teachers saved · ${who}`, error: "" });
    setShowAssignForm(false);
    const updated = await getStudentAssignments(student.id);
    setAssignments(updated);
    onAssigned?.();
  };

  const handleRemoveAssignment = async (assignmentId: string) => {
    const teacher = assignments.find((a) => a.id === assignmentId)?.teacher_name ?? "Teacher";
    setRemovingId(assignmentId);
    const result = await removeAssignment(assignmentId);
    setRemovingId(null);
    const ok = notify(result, {
      success: `Removed ${teacher} · ${who}`,
      error: `Couldn't remove ${teacher} · ${who}`,
      retry: () => void handleRemoveAssignment(assignmentId),
    });
    if (!ok) return;
    setAssignments((prev) => prev.filter((a) => a.id !== assignmentId));
    onAssigned?.();
  };

  const isProgramTakenForAll = (program: string) =>
    selectedTeacherIds.size > 0 &&
    [...selectedTeacherIds].every((tid) =>
      assignments.some(
        (a) =>
          a.teacher_id === tid &&
          a.program === program &&
          a.id !== editingAssignment?.id,
      ),
    );

  const takenPrograms = new Set(
    Object.keys(PROGRAM_LABELS).filter((p) => isProgramTakenForAll(p)),
  );

  const title = student?.child_legal_name
    ? `Assign Teachers — ${student.child_legal_name}`
    : "Assign Teachers";

  const canSave =
    !assignSaving &&
    selectedTeacherIds.size > 0 &&
    !!selectedProgram &&
    !!selectedClassroom;

  return (
    <AdminSheet
      isOpen={!!student}
      onClose={onClose}
      title={title}
      icon="🍎"
      note={student?.child_grade ? `Grade: ${student.child_grade}` : undefined}
    >
      <SheetSection title="Teacher Assignments">
        {assignmentsLoading ? (
          <Skeleton className="h-14 w-full !rounded-[18px]" />
        ) : assignments.length === 0 ? (
          <p className="text-sm font-semibold text-[var(--sf-soft)]">No teachers assigned</p>
        ) : (
          <ul className="flex flex-col gap-2">
            {assignments.map((a) => (
              <li key={a.id} className="flex items-center gap-3 rounded-[18px] bg-[var(--sf-cream)] py-2.5 pl-3.5 pr-2">
                <PersonAvatar id={a.teacher_id} name={a.teacher_name} size="md" />
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-sm font-extrabold">{a.teacher_name ?? "—"}</span>
                  <span className="block truncate text-xs font-semibold text-[var(--sf-soft)]">
                    {PROGRAM_LABELS[a.program] ?? a.program} ·{" "}
                    {CLASSROOM_LABELS[a.classroom ?? ""] ?? a.classroom ?? "—"}
                  </span>
                </span>
                <span className="flex shrink-0 gap-1">
                  <button
                    type="button"
                    onClick={() => handleShowAssignForm(a)}
                    aria-label={`Edit ${a.teacher_name ?? "assignment"}`}
                    className="min-h-10 rounded-full px-3 text-sm font-extrabold text-[var(--sf-sage-deep)] transition hover:bg-[var(--sf-mint)] focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-[var(--sf-sky)] cursor-pointer"
                  >
                    Edit
                  </button>
                  <button
                    type="button"
                    onClick={() => handleRemoveAssignment(a.id)}
                    disabled={removingId === a.id}
                    aria-label={`Remove ${a.teacher_name ?? "assignment"}`}
                    className="inline-flex min-h-10 items-center gap-1.5 rounded-full px-3 text-sm font-extrabold text-[var(--sf-coral-deep)] transition hover:bg-[var(--sf-coral)]/20 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-[var(--sf-sky)] disabled:opacity-50 cursor-pointer"
                  >
                    {removingId === a.id ? <Spinner /> : null}
                    Remove
                  </button>
                </span>
              </li>
            ))}
          </ul>
        )}
        {!showAssignForm && (
          <button type="button" onClick={() => handleShowAssignForm()} className={`${btnGhostSm} self-start`}>
            + Assign Teacher
          </button>
        )}
        {showAssignForm && (
          <div className="mt-1 flex flex-col gap-5 border-t border-[var(--sf-ink)]/[0.08] pt-4">
            <p className="text-sm font-extrabold">
              {editingAssignment ? "Edit Assignment" : "Assign Teacher"}
            </p>
            {teachersLoading ? (
              <div className="grid grid-cols-2 gap-2" role="status">
                <span className="sr-only">Loading teachers…</span>
                {[0, 1, 2, 3].map((i) => (
                  <Skeleton key={i} className="h-28 !rounded-[18px]" />
                ))}
              </div>
            ) : (
              <div className="grid grid-cols-2 gap-2" role="group" aria-label="Teachers">
                {teachers.map((t) => {
                  const selected = selectedTeacherIds.has(t.id);
                  return (
                    <button
                      key={t.id}
                      type="button"
                      aria-pressed={selected}
                      onClick={() => {
                        const next = new Set(selectedTeacherIds);
                        if (next.has(t.id)) next.delete(t.id);
                        else next.add(t.id);
                        setSelectedTeacherIds(next);
                        if (selectedProgram) {
                          const allTaken =
                            next.size > 0 &&
                            [...next].every((tid) =>
                              assignments.some(
                                (a) =>
                                  a.teacher_id === tid &&
                                  a.program === selectedProgram &&
                                  a.id !== editingAssignment?.id,
                              ),
                            );
                          if (allTaken) setSelectedProgram("");
                        }
                      }}
                      className={`relative flex flex-col items-start gap-2 rounded-[18px] p-3 text-left transition focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-[var(--sf-sky)] cursor-pointer ${
                        selected
                          ? "bg-[var(--sf-mint)] ring-2 ring-[var(--sf-sage)]"
                          : "bg-white ring-1 ring-[var(--sf-ink)]/10 hover:bg-[var(--sf-cream)]"
                      }`}
                    >
                      <span className="relative">
                        <PersonAvatar id={t.id} name={t.full_name} size="md" />
                        {selected && (
                          <span className="absolute -bottom-0.5 -right-0.5 flex h-5 w-5 items-center justify-center rounded-full bg-[var(--sf-sage)] text-white ring-2 ring-white" aria-hidden="true">
                            <CheckIcon className="h-3 w-3" />
                          </span>
                        )}
                      </span>
                      <span className="min-w-0">
                        <span className="block break-words text-sm font-extrabold">{t.full_name ?? t.id}</span>
                        <span className="block text-xs font-semibold text-[var(--sf-soft)]">
                          {t.role === "super_admin" ? "Admin" : "Teacher"}
                        </span>
                      </span>
                    </button>
                  );
                })}
              </div>
            )}
            <div role="group" aria-label="Program">
              <p className={groupLabel}>Program</p>
              <div className="flex flex-wrap gap-2">
                {[
                  { value: "summer_26", label: "Summer 2026" },
                  { value: "school_year_26_27", label: "School Year 2026–2027" },
                  { value: "homeschool_drop_in", label: "Homeschool Drop-In" },
                ].map((opt) => {
                  const isTaken = takenPrograms.has(opt.value);
                  return (
                    <ChoicePill
                      key={opt.value}
                      selected={selectedProgram === opt.value}
                      disabled={isTaken}
                      onClick={() => {
                        if (!isTaken)
                          setSelectedProgram((prev) => (prev === opt.value ? "" : opt.value));
                      }}
                    >
                      {opt.label}
                    </ChoicePill>
                  );
                })}
              </div>
            </div>
            <div role="group" aria-label="Classroom">
              <p className={groupLabel}>Classroom</p>
              <div className="flex flex-wrap gap-2">
                {[
                  { value: "prek_1st", label: "Pre-K – 1st" },
                  { value: "2nd_4th", label: "2nd – 4th" },
                ].map((opt) => (
                  <ChoicePill
                    key={opt.value}
                    selected={selectedClassroom === opt.value}
                    onClick={() => setSelectedClassroom((prev) => (prev === opt.value ? "" : opt.value))}
                  >
                    {opt.label}
                  </ChoicePill>
                ))}
              </div>
            </div>
            {assignError && (
              <p role="alert" className="text-sm font-bold text-[var(--sf-coral-deep)]">
                {assignError}
              </p>
            )}
            <div className="flex gap-2">
              <button type="button" onClick={handleSaveAssignment} disabled={!canSave} className={`${btnSageSm} flex-1 justify-center`}>
                {assignSaving ? <Spinner /> : null}
                {assignSaving ? "Saving…" : "Save"}
              </button>
              <button
                type="button"
                onClick={() => {
                  setShowAssignForm(false);
                  setEditingAssignment(null);
                }}
                className={`${btnGhostSm} flex-1 justify-center`}
              >
                Cancel
              </button>
            </div>
          </div>
        )}
      </SheetSection>
    </AdminSheet>
  );
}
