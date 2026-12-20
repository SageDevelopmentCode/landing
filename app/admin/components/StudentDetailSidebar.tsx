'use client'

import { useState, useEffect } from 'react'
import AdminSheet, { AdminConfirm } from '../_garden/AdminSheet'
import { SheetField, SheetFileList, SheetSection } from '../_garden/sheetParts'
import { PersonAvatar } from '../_garden/avatar'
import { StatusPill, TINT_PILL, type Tint } from '../_garden/status'
import { useNotify } from '../_garden/feedback'
import { Skeleton } from '@/app/parent/_garden/states'
import { btnGhostSm } from '@/app/parent/_garden/ui'
import { deleteStudent } from '../../actions/deleteStudent'
import { getAdminEnrollmentData } from '../../actions/getAdminEnrollmentData'
import { getAdminImmunizationFiles } from '../../actions/getAdminImmunizationFiles'
import { getAdminImmunizationDownloadUrl } from '../../actions/getAdminImmunizationDownloadUrl'
import { adminUploadImmunizationRecord } from '../../actions/adminUploadImmunizationRecord'
import { adminDeleteImmunizationRecord } from '../../actions/adminDeleteImmunizationRecord'
import { listHealthInfoForms } from '../../actions/listHealthInfoForms'
import { uploadHealthInfoForm } from '../../actions/uploadHealthInfoForm'
import { deleteHealthInfoForm } from '../../actions/deleteHealthInfoForm'
import { getHealthInfoFormUrl } from '../../actions/getHealthInfoFormUrl'
import { ShieldCheck, Pill, Users, ChevronDown, FileText } from 'lucide-react'
import type { FileObject } from '@supabase/storage-js'
import type { StudentAuthorizedPickupPerson } from '../../actions/getAdminEnrollmentData'
import { AdminAuthorizedPickupEditor } from './AdminAuthorizedPickupEditor'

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

interface StudentDetailSidebarProps {
  student: Student | null
  loading: boolean
  onClose: () => void
  onStudentDeleted?: (studentId: string) => void
}

type ActivePanel = 'immunizations' | 'medications' | 'pickup' | 'healthForms' | null

const CHIP_TINT: Record<'red' | 'amber' | 'orange' | 'blue' | 'sage', Tint> = {
  red: 'coral',
  amber: 'butter',
  orange: 'peach',
  blue: 'sky',
  sage: 'mint',
}

function Chip({ label, color }: { label: string; color: 'red' | 'amber' | 'orange' | 'blue' | 'sage' }) {
  return <StatusPill tint={CHIP_TINT[color]} size="xs">{label}</StatusPill>
}

function LoadingSkeleton() {
  return (
    <div className="flex flex-col gap-4" role="status" aria-live="polite">
      <span className="sr-only">Loading student…</span>
      <div className="flex items-center gap-4">
        <Skeleton className="h-[72px] w-[72px] !rounded-full" />
        <div className="flex flex-1 flex-col gap-2">
          <Skeleton className="h-5 w-3/5" />
          <Skeleton className="h-3.5 w-2/5" />
        </div>
      </div>
      <div className="grid grid-cols-4 gap-2">
        {[0, 1, 2, 3].map((i) => <Skeleton key={i} className="h-[76px] !rounded-[18px]" />)}
      </div>
      <Skeleton className="h-28 !rounded-[24px]" />
      <Skeleton className="h-28 !rounded-[24px]" />
    </div>
  )
}

/** `{ error }`-style action results as a `useNotify` result. */
const asResult = (r: unknown) =>
  r && typeof r === 'object' && 'error' in r && (r as { error?: string | null }).error
    ? { success: false, error: (r as { error: string }).error }
    : { success: true }

function ImmunizationPanel({ student }: { student: Student }) {
  const [files, setFiles] = useState<FileObject[]>([])
  const [loadingFiles, setLoadingFiles] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [uploading, setUploading] = useState(false)
  const [deletingPath, setDeletingPath] = useState<string | null>(null)
  const [openingPath, setOpeningPath] = useState<string | null>(null)
  const notify = useNotify()
  const who = student.child_legal_name ?? 'this student'

  const load = async () => {
    setLoadingFiles(true)
    const res = await getAdminImmunizationFiles(student.parent_id, student.id)
    if (res.error) setError(res.error)
    else setFiles(res.files as FileObject[])
    setLoadingFiles(false)
  }

  useEffect(() => {
    let cancelled = false
    getAdminImmunizationFiles(student.parent_id, student.id).then((res) => {
      if (cancelled) return
      if (res.error) setError(res.error)
      else setFiles(res.files as FileObject[])
      setLoadingFiles(false)
    })
    return () => { cancelled = true }
  }, [student.id, student.parent_id])

  const handleUpload = async (file: File) => {
    setError(null)
    const accepted = ['application/pdf', 'image/jpeg', 'image/png', 'image/webp', 'image/heic']
    if (!accepted.includes(file.type)) { setError('Unsupported file type. Use PDF, JPEG, PNG, WEBP, or HEIC.'); return }
    if (file.size > 10 * 1024 * 1024) { setError('File exceeds 10 MB.'); return }
    if (files.length >= 10) { setError('Maximum 10 files allowed.'); return }
    setUploading(true)
    const fd = new FormData()
    fd.append('parentId', student.parent_id)
    fd.append('studentId', student.id)
    fd.append('file', file)
    const result = await adminUploadImmunizationRecord(fd)
    notify(asResult(result), {
      success: `Immunization record uploaded · ${who}`,
      successMessage: file.name,
      error: `Couldn't upload · ${who}`,
      retry: () => void handleUpload(file),
    })
    if ('error' in result && result.error) setError(result.error)
    else await load()
    setUploading(false)
  }

  const handleDelete = async (path: string) => {
    setDeletingPath(path)
    const result = await adminDeleteImmunizationRecord(path)
    notify(asResult(result), {
      success: `Immunization record deleted · ${who}`,
      error: `Couldn't delete the file · ${who}`,
      retry: () => void handleDelete(path),
    })
    if ('error' in result && result.error) setError(result.error)
    else await load()
    setDeletingPath(null)
  }

  const handleOpen = async (path: string) => {
    setOpeningPath(path)
    const result = await getAdminImmunizationDownloadUrl(path)
    setOpeningPath(null)
    if ('error' in result) { setError(result.error ?? 'Failed to get URL'); return }
    if ('url' in result && result.url) window.open(result.url, '_blank')
  }

  return (
    <SheetFileList
      loading={loadingFiles}
      files={files.map((f) => ({ key: `${student.parent_id}/${student.id}/${f.name}`, name: f.name.replace(/^\d+-/, '') }))}
      onOpen={(path) => void handleOpen(path)}
      openingKey={openingPath}
      onDelete={(path) => void handleDelete(path)}
      deletingKey={deletingPath}
      onUpload={(file) => void handleUpload(file)}
      uploading={uploading}
      max={10}
      accept=".pdf,.jpg,.jpeg,.png,.webp,.heic"
      dropLabel="Drop file or click to upload"
      hint="PDF, JPEG, PNG, WEBP, HEIC · max 10 MB"
      error={error}
      emptyLabel="No immunization records on file."
    />
  )
}

function HealthInfoFormsPanel({ student }: { student: Student }) {
  const [healthForms, setHealthForms] = useState<FileObject[]>([])
  const [isLoadingHealthForms, setIsLoadingHealthForms] = useState(true)
  const [isUploadingHealthForm, setIsUploadingHealthForm] = useState(false)
  const [deletingHealthFormPath, setDeletingHealthFormPath] = useState<string | null>(null)
  const [healthFormError, setHealthFormError] = useState<string | null>(null)
  const [loadingHealthFormPreviewPath, setLoadingHealthFormPreviewPath] = useState<string | null>(null)
  const notify = useNotify()
  const who = student.child_legal_name ?? 'this student'

  const MAX_HEALTH_FORM_FILES = 10
  const HEALTH_FORM_MAX_FILE_SIZE = 10 * 1024 * 1024
  const HEALTH_FORM_ACCEPTED_TYPES = ['application/pdf', 'image/jpeg', 'image/png', 'image/webp', 'image/heic']

  const loadHealthForms = async () => {
    setIsLoadingHealthForms(true)
    const res = await listHealthInfoForms(student.id)
    if ('error' in res) setHealthFormError(res.error ?? 'Failed to load files')
    else setHealthForms(res.files as FileObject[])
    setIsLoadingHealthForms(false)
  }

  useEffect(() => {
    let cancelled = false
    listHealthInfoForms(student.id).then((res) => {
      if (cancelled) return
      if ('error' in res) setHealthFormError(res.error ?? 'Failed to load files')
      else setHealthForms(res.files as FileObject[])
      setIsLoadingHealthForms(false)
    })
    return () => { cancelled = true }
  }, [student.id])

  const handleHealthFormUpload = async (file: File) => {
    setHealthFormError(null)
    if (!HEALTH_FORM_ACCEPTED_TYPES.includes(file.type)) { setHealthFormError('Unsupported file type. Use PDF, JPEG, PNG, WEBP, or HEIC.'); return }
    if (file.size > HEALTH_FORM_MAX_FILE_SIZE) { setHealthFormError('File exceeds 10 MB.'); return }
    if (healthForms.length >= MAX_HEALTH_FORM_FILES) { setHealthFormError('Maximum 10 files allowed.'); return }
    setIsUploadingHealthForm(true)
    const fd = new FormData()
    fd.append('studentId', student.id)
    fd.append('file', file)
    const result = await uploadHealthInfoForm(fd)
    notify(asResult(result), {
      success: `Health form uploaded · ${who}`,
      successMessage: file.name,
      error: `Couldn't upload · ${who}`,
      retry: () => void handleHealthFormUpload(file),
    })
    if ('error' in result && result.error) setHealthFormError(result.error)
    else await loadHealthForms()
    setIsUploadingHealthForm(false)
  }

  const handleDeleteHealthForm = async (path: string) => {
    setDeletingHealthFormPath(path)
    const result = await deleteHealthInfoForm(path)
    notify(asResult(result), {
      success: `Health form deleted · ${who}`,
      error: `Couldn't delete the file · ${who}`,
      retry: () => void handleDeleteHealthForm(path),
    })
    if ('error' in result && result.error) setHealthFormError(result.error)
    else await loadHealthForms()
    setDeletingHealthFormPath(null)
  }

  const handleOpenHealthForm = async (path: string) => {
    setLoadingHealthFormPreviewPath(path)
    const result = await getHealthInfoFormUrl(path)
    setLoadingHealthFormPreviewPath(null)
    if ('error' in result) { setHealthFormError(result.error ?? 'Failed to get URL'); return }
    if ('url' in result && result.url) window.open(result.url, '_blank')
  }

  return (
    <SheetFileList
      loading={isLoadingHealthForms}
      files={healthForms.map((f) => ({ key: `forms/${student.id}/${f.name}`, name: f.name.replace(/^\d+-/, '') }))}
      onOpen={(path) => void handleOpenHealthForm(path)}
      openingKey={loadingHealthFormPreviewPath}
      onDelete={(path) => void handleDeleteHealthForm(path)}
      deletingKey={deletingHealthFormPath}
      onUpload={(file) => void handleHealthFormUpload(file)}
      uploading={isUploadingHealthForm}
      max={MAX_HEALTH_FORM_FILES}
      accept=".pdf,.jpg,.jpeg,.png,.webp,.heic"
      dropLabel="Drop file or click to upload"
      hint="PDF, JPEG, PNG, WEBP, HEIC · max 10 MB"
      error={healthFormError}
      emptyLabel="No health info forms on file."
    />
  )
}

function MedicationsPanel({ medications, plan }: {
  medications: { name: string; condition: string; dosage: string; physician: string; physicianPhone: string; expiration: string; isDaily: boolean; isEmergencyOnly: boolean }[]
  plan: { emergency_procedure?: string | null; special_instructions?: string | null } | null
}) {
  if (medications.length === 0 && !plan?.emergency_procedure && !plan?.special_instructions) {
    return <p className="text-sm font-semibold text-[var(--sf-soft)]">No medication plan on file.</p>
  }

  return (
    <div className="flex flex-col gap-2.5">
      {medications.map((med, i) => (
        <div key={i} className="rounded-[18px] bg-white px-4 py-3 ring-1 ring-[var(--sf-ink)]/[0.06]">
          <div className="mb-1.5 flex items-start justify-between gap-2">
            <span className="text-sm font-extrabold">{med.name}</span>
            <span className="flex shrink-0 gap-1">
              {med.isDaily && <Chip label="Daily" color="sage" />}
              {med.isEmergencyOnly && <Chip label="Emergency" color="orange" />}
            </span>
          </div>
          <div className="flex flex-col gap-0.5 text-xs font-semibold text-[var(--sf-soft)]">
            {med.condition && <span>Condition: {med.condition}</span>}
            {med.dosage && <span>Dosage: {med.dosage}</span>}
            {med.physician && <span>Dr. {med.physician}{med.physicianPhone ? ` · ${med.physicianPhone}` : ''}</span>}
            {med.expiration && <span className="opacity-80">Expires: {med.expiration}</span>}
          </div>
        </div>
      ))}
      {plan?.emergency_procedure && (
        <div>
          <p className="mb-0.5 text-xs font-bold text-[var(--sf-soft)]">Emergency Procedure</p>
          <p className="whitespace-pre-wrap text-sm font-semibold leading-relaxed">{plan.emergency_procedure}</p>
        </div>
      )}
      {plan?.special_instructions && (
        <div>
          <p className="mb-0.5 text-xs font-bold text-[var(--sf-soft)]">Special Instructions</p>
          <p className="whitespace-pre-wrap text-sm font-semibold leading-relaxed">{plan.special_instructions}</p>
        </div>
      )}
    </div>
  )
}

/** One of the four record toggles under the profile header. */
function PanelToggle({
  label,
  icon,
  tint,
  count,
  open,
  onClick,
  controls,
}: {
  label: string
  icon: React.ReactNode
  tint: Tint
  count?: number
  open: boolean
  onClick: () => void
  controls: string
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-expanded={open}
      aria-controls={controls}
      className={`relative flex min-h-[76px] flex-col items-center justify-center gap-1 rounded-[18px] px-1.5 py-2.5 text-center transition focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-[var(--sf-sky)] cursor-pointer ${
        open ? `${TINT_PILL[tint]} ring-2 ring-current/30` : 'bg-white text-[var(--sf-soft)] ring-1 ring-[var(--sf-ink)]/[0.08] hover:text-[var(--sf-ink)]'
      }`}
    >
      <span aria-hidden="true">{icon}</span>
      <span className="text-[11px] font-extrabold leading-tight">{label}</span>
      {count != null && count > 0 && (
        <span className={`absolute right-1.5 top-1.5 flex h-5 min-w-5 items-center justify-center rounded-full px-1 text-[10px] font-extrabold ${TINT_PILL[tint]} ring-2 ring-white`}>
          {count}
          <span className="sr-only"> on file</span>
        </span>
      )}
      <ChevronDown className={`h-3 w-3 transition-transform ${open ? 'rotate-180' : ''}`} aria-hidden="true" />
    </button>
  )
}

export function StudentDetailSidebar({ student, loading, onClose, onStudentDeleted }: StudentDetailSidebarProps) {
  const dob =
    student?.dob_month && student?.dob_day && student?.dob_year
      ? `${student.dob_month}/${student.dob_day}/${student.dob_year}`
      : null

  const [showDeleteConfirm, setShowDeleteConfirm] = useState(false)
  const [isDeleting, setIsDeleting] = useState(false)
  const [deleteError, setDeleteError] = useState<string | null>(null)
  const [activePanel, setActivePanel] = useState<ActivePanel>(null)

  // Enrollment data
  const [enrollmentLoading, setEnrollmentLoading] = useState(true)
  const [medications, setMedications] = useState<{ name: string; condition: string; dosage: string; physician: string; physicianPhone: string; expiration: string; isDaily: boolean; isEmergencyOnly: boolean }[]>([])
  const [medicationPlan, setMedicationPlan] = useState<{ emergency_procedure?: string | null; special_instructions?: string | null } | null>(null)
  const [pickupPersons, setPickupPersons] = useState<StudentAuthorizedPickupPerson[]>([])
  const [pickupEffectiveUntil, setPickupEffectiveUntil] = useState<string | null>(null)
  const [pickupDateOfRequest, setPickupDateOfRequest] = useState<string | null>(null)
  const [pickupReloadKey, setPickupReloadKey] = useState(0)
  const [immunizationCount, setImmunizationCount] = useState<number | null>(null)
  const notify = useNotify()
  const who = student?.child_legal_name ?? 'this student'

  useEffect(() => {
    if (!student) return

    let cancelled = false
    getAdminEnrollmentData(student.parent_id, [student.id]).then((data) => {
      if (cancelled) return
      const medData = data.medicationPlanByStudent[student.id]
      if (medData) {
        setMedicationPlan(medData.plan)
        setMedications(
          (medData.medications ?? []).map((m) => ({
            name: m.medication_name ?? '',
            condition: m.condition_reason ?? '',
            dosage: m.dosage_frequency ?? '',
            physician: m.physician_name ?? '',
            physicianPhone: m.physician_phone ?? '',
            expiration: m.expiration_date ?? '',
            isDaily: m.is_daily ?? false,
            isEmergencyOnly: m.is_emergency_only ?? false,
          }))
        )
      }
      const pickupData = data.authorizedPickupByStudent[student.id]
      if (pickupData) {
        setPickupPersons(pickupData.persons ?? [])
        setPickupEffectiveUntil(pickupData.plan?.effective_until ?? null)
        setPickupDateOfRequest(pickupData.plan?.date_of_request ?? null)
      }
      setImmunizationCount(data.immunizationFileCountByStudent[student.id] ?? 0)
      setEnrollmentLoading(false)
    }).catch(() => {
      if (!cancelled) setEnrollmentLoading(false)
    })
    return () => { cancelled = true }
  }, [student?.id, student?.parent_id])

  const handleDelete = async () => {
    if (!student || isDeleting) return
    setIsDeleting(true)
    setDeleteError(null)
    const result = await deleteStudent(student.id)
    setIsDeleting(false)
    notify(result, {
      success: `Deleted · ${who}`,
      error: `Couldn't delete · ${who}`,
      retry: () => void handleDelete(),
    })
    if (result.success) {
      setShowDeleteConfirm(false)
      if (onStudentDeleted) onStudentDeleted(student.id)
      onClose()
    } else {
      setDeleteError(result.error ?? 'Failed to delete student')
    }
  }

  const reloadPickupData = () => {
    if (!student) return
    getAdminEnrollmentData(student.parent_id, [student.id]).then((data) => {
      const pickupData = data.authorizedPickupByStudent[student.id]
      if (pickupData) {
        setPickupPersons(pickupData.persons ?? [])
        setPickupEffectiveUntil(pickupData.plan?.effective_until ?? null)
        setPickupDateOfRequest(pickupData.plan?.date_of_request ?? null)
        setPickupReloadKey((k) => k + 1)
      }
    })
  }

  const togglePanel = (panel: ActivePanel) => {
    setActivePanel((prev) => (prev === panel ? null : panel))
  }

  // Health flag chips
  const hasAllergies = student?.has_allergies === 'yes' || student?.has_allergies === 'true' || student?.has_allergies === 'Yes'
  const hasMedical = student?.has_medical_conditions === 'yes' || student?.has_medical_conditions === 'true' || student?.has_medical_conditions === 'Yes'
  const hasEmergencyMeds = student?.has_emergency_medications === 'yes' || student?.has_emergency_medications === 'true' || student?.has_emergency_medications === 'Yes'
  const needsAide = student?.needs_aide === 'yes' || student?.needs_aide === 'true' || student?.needs_aide === 'Yes'
  const hasHistoryFlags = !!student?.history_flags && student.history_flags !== 'no' && student.history_flags !== 'No' && student.history_flags !== 'false'

  const footer = (
    <button
      type="button"
      onClick={() => { setDeleteError(null); setShowDeleteConfirm(true) }}
      className={`${btnGhostSm} !text-[var(--sf-coral-deep)]`}
    >
      Delete Student
    </button>
  )

  const panelBox = (tint: Tint, title: string, id: string, body: React.ReactNode) => (
    <section id={id} className="mb-4 rounded-[24px] bg-white p-4 ring-1 ring-[var(--sf-ink)]/[0.06] sm:p-5">
      <h3 className="mb-3 flex items-center gap-2 text-base font-extrabold">
        <span className={`h-2.5 w-2.5 rounded-full ${TINT_PILL[tint]}`} aria-hidden="true" />
        {title}
      </h3>
      {body}
    </section>
  )

  return (
    <>
      <AdminConfirm
        open={showDeleteConfirm}
        onClose={() => setShowDeleteConfirm(false)}
        onConfirm={() => void handleDelete()}
        title="Delete this student?"
        body={
          <>
            This student will be hidden from the admin panel. The record is preserved and can be recovered from the database if needed.
            {deleteError && (
              <span role="alert" className="mt-3 block text-sm font-bold text-[var(--sf-coral-deep)]">{deleteError}</span>
            )}
          </>
        }
        confirmLabel="Confirm Delete"
        busyLabel="Deleting…"
        busy={isDeleting}
      />

      <AdminSheet
        isOpen={!!student}
        onClose={onClose}
        title={student?.child_legal_name ?? 'Unknown Student'}
        icon="🧒"
        footer={footer}
      >
        {loading ? (
          <LoadingSkeleton />
        ) : student ? (
          <div>
            {/* Profile Header */}
            <div className="mb-4 flex items-center gap-4 rounded-[24px] bg-white p-4 ring-1 ring-[var(--sf-ink)]/[0.06] sm:p-5">
              <PersonAvatar id={student.id} name={student.child_legal_name} src={student.profile_image_url} size="lg" />
              <div className="min-w-0 flex-1">
                <p className="sf-display truncate text-xl leading-tight">{student.child_legal_name ?? 'Unknown Student'}</p>
                {student.child_grade && (
                  <p className="mt-0.5 text-sm font-extrabold text-[var(--sf-sage-deep)]">Grade {student.child_grade}</p>
                )}
                {(dob || student.parent_name) && (
                  <div className="mt-2 flex flex-wrap gap-1.5">
                    {dob && (
                      <span className="rounded-full bg-[var(--sf-cream)] px-2.5 py-0.5 text-xs font-bold text-[var(--sf-soft)]">DOB {dob}</span>
                    )}
                    {student.parent_name && (
                      <span className="rounded-full bg-[var(--sf-cream)] px-2.5 py-0.5 text-xs font-bold text-[var(--sf-soft)]">{student.parent_name}</span>
                    )}
                  </div>
                )}
                {(hasAllergies || hasMedical || hasEmergencyMeds || needsAide || hasHistoryFlags) && (
                  <div className="mt-2 flex flex-wrap gap-1.5">
                    {hasAllergies && <Chip label="Allergies" color="amber" />}
                    {hasMedical && <Chip label="Medical Conditions" color="red" />}
                    {hasEmergencyMeds && <Chip label="Emergency Meds" color="orange" />}
                    {needsAide && <Chip label="Needs Aide" color="blue" />}
                    {hasHistoryFlags && <Chip label="History Flags" color="red" />}
                  </div>
                )}
              </div>
            </div>

            {/* Quick Access Buttons */}
            <div className="mb-4 grid grid-cols-2 gap-2 min-[420px]:grid-cols-4">
              <PanelToggle label="Immunizations" icon={<ShieldCheck className="h-5 w-5" />} tint="mint" count={immunizationCount ?? undefined} open={activePanel === 'immunizations'} onClick={() => togglePanel('immunizations')} controls="student-panel-immunizations" />
              <PanelToggle label="Health Forms" icon={<FileText className="h-5 w-5" />} tint="mint" open={activePanel === 'healthForms'} onClick={() => togglePanel('healthForms')} controls="student-panel-health" />
              <PanelToggle label="Medications" icon={<Pill className="h-5 w-5" />} tint="peach" count={medications.length} open={activePanel === 'medications'} onClick={() => togglePanel('medications')} controls="student-panel-meds" />
              <PanelToggle label="Auth. Pickup" icon={<Users className="h-5 w-5" />} tint="sky" count={pickupPersons.length} open={activePanel === 'pickup'} onClick={() => togglePanel('pickup')} controls="student-panel-pickup" />
            </div>

            {enrollmentLoading && (
              <p className="mb-3 text-center text-xs font-bold text-[var(--sf-soft)]" role="status">Loading records…</p>
            )}

            {activePanel === 'immunizations' &&
              panelBox('mint', 'Immunization Records', 'student-panel-immunizations', <ImmunizationPanel key={student.id} student={student} />)}

            {activePanel === 'healthForms' &&
              panelBox('mint', 'Health Information Forms', 'student-panel-health', <HealthInfoFormsPanel key={student.id} student={student} />)}

            {activePanel === 'medications' &&
              panelBox('peach', 'Medication Plan', 'student-panel-meds', <MedicationsPanel medications={medications} plan={medicationPlan} />)}

            {activePanel === 'pickup' &&
              panelBox(
                'sky',
                'Authorized Pickup Persons',
                'student-panel-pickup',
                <AdminAuthorizedPickupEditor
                  key={`${student.id}-${pickupReloadKey}`}
                  parentId={student.parent_id}
                  studentId={student.id}
                  persons={pickupPersons}
                  dateOfRequest={pickupDateOfRequest}
                  effectiveUntil={pickupEffectiveUntil}
                  onSaved={reloadPickupData}
                  studentName={student.child_legal_name}
                />,
              )}

            <SheetSection title="Student Info">
              <SheetField label="Full Name" value={student.child_legal_name} />
              <SheetField label="Grade" value={student.child_grade} />
              <SheetField label="Date of Birth" value={dob} />
              <SheetField label="Parent / Guardian" value={student.parent_name} />
              <SheetField label="Special Interests" value={student.special_interests} />
            </SheetSection>

            {(student.has_medical_conditions || student.has_allergies || student.has_emergency_medications) && (
              <SheetSection title="Medical">
                <SheetField label="Has Medical Conditions" value={student.has_medical_conditions} />
                <SheetField label="Medical Details" value={student.medical_conditions_description} />
                <SheetField label="Has Allergies" value={student.has_allergies} />
                <SheetField label="Allergy Details" value={student.allergies_description} />
                <SheetField label="Has Emergency Medications" value={student.has_emergency_medications} />
                <SheetField label="Emergency Medication Details" value={student.emergency_medications_description} />
              </SheetSection>
            )}

            {(student.needs_aide || student.history_flags) && (
              <SheetSection title="Support Needs">
                <SheetField label="Needs Aide" value={student.needs_aide} />
                <SheetField label="Aide Details" value={student.needs_aide_description} />
                <SheetField label="History Flags" value={student.history_flags} />
                <SheetField label="History Explanation" value={student.history_explanation} />
              </SheetSection>
            )}

            {(student.learning_style || student.strengths_interests || student.current_challenges || student.dysregulation_response || student.regulation_strategies || student.activities_to_avoid) && (
              <SheetSection title="Learning Profile">
                <SheetField label="Learning Style" value={student.learning_style} />
                <SheetField label="Strengths & Interests" value={student.strengths_interests} />
                <SheetField label="Current Challenges" value={student.current_challenges} />
                <SheetField label="Dysregulation Response" value={student.dysregulation_response} />
                <SheetField label="Regulation Strategies" value={student.regulation_strategies} />
                <SheetField label="Activities to Avoid" value={student.activities_to_avoid} />
              </SheetSection>
            )}
          </div>
        ) : null}
      </AdminSheet>
    </>
  )
}
