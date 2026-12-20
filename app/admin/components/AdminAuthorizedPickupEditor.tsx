'use client'

import { useId, useState } from 'react'
import { Car, Clock, Plus } from 'lucide-react'
import { AdminConfirm } from '../_garden/AdminSheet'
import { useNotify } from '../_garden/feedback'
import { inputCls, IconButton, PencilIcon, TrashIcon } from '@/app/parent/_garden/fields'
import { linkSoft } from '@/app/parent/_garden/ui'
import { adminSaveAuthorizedPickup } from '@/app/actions/adminSaveAuthorizedPickup'
import type { StudentAuthorizedPickupPerson } from '@/app/actions/getAdminEnrollmentData'
import {
  PickupPersonForm,
  blankPickupPerson,
  pickupPersonRowToEditable,
  validatePickupPersonEntry,
  editableToPickupEntries,
  type EditablePickupPerson,
} from '@/app/components/authorized-pickup/PickupPersonForm'

type Props = {
  parentId: string
  studentId: string
  persons: StudentAuthorizedPickupPerson[]
  dateOfRequest: string | null
  effectiveUntil: string | null
  onSaved: () => void
  /** Names the student in save toasts. */
  studentName?: string | null
}

export function AdminAuthorizedPickupEditor({
  parentId,
  studentId,
  persons: initialPersons,
  dateOfRequest: initialDateOfRequest,
  effectiveUntil: initialEffectiveUntil,
  onSaved,
  studentName,
}: Props) {
  const notify = useNotify()
  const idBase = useId()
  const [pendingRemove, setPendingRemove] = useState<EditablePickupPerson | null>(null)
  const [persons, setPersons] = useState<EditablePickupPerson[]>(() =>
    initialPersons.map(pickupPersonRowToEditable)
  )
  const [dateOfRequest, setDateOfRequest] = useState(initialDateOfRequest ?? '')
  const [effectiveUntil, setEffectiveUntil] = useState(initialEffectiveUntil ?? '')
  const [editingKey, setEditingKey] = useState<string | null>(null)
  const [editDraft, setEditDraft] = useState<EditablePickupPerson | null>(null)
  const [addingNew, setAddingNew] = useState(false)
  const [newDraft, setNewDraft] = useState<EditablePickupPerson>(() => blankPickupPerson())
  const [saving, setSaving] = useState(false)
  const [formError, setFormError] = useState<string | null>(null)

  async function commitSave(updatedPersons: EditablePickupPerson[]) {
    setSaving(true)
    setFormError(null)
    const result = await adminSaveAuthorizedPickup(parentId, {
      studentId,
      dateOfRequest: dateOfRequest || new Date().toISOString().slice(0, 10),
      effectiveUntil: effectiveUntil || '',
      persons: editableToPickupEntries(updatedPersons),
    })
    setSaving(false)
    notify(result.error ? { success: false, error: result.error } : { success: true }, {
      success: 'Authorized pickup saved',
      successMessage: studentName ?? undefined,
      error: `Couldn't save authorized pickup${studentName ? ` · ${studentName}` : ''}`,
      retry: () => void commitSave(updatedPersons),
    })
    if (result.error) {
      setFormError(result.error)
      return false
    }
    onSaved()
    return true
  }

  async function handleSaveEdit() {
    if (!editDraft) return
    const err = validatePickupPersonEntry(editDraft)
    if (err) {
      setFormError(err)
      return
    }
    const updated = persons.map((p) => (p._key === editDraft._key ? editDraft : p))
    const ok = await commitSave(updated)
    if (ok) {
      setPersons(updated)
      setEditingKey(null)
      setEditDraft(null)
    }
  }

  async function handleSaveNew() {
    const err = validatePickupPersonEntry(newDraft)
    if (err) {
      setFormError(err)
      return
    }
    const updated = [...persons, newDraft]
    const ok = await commitSave(updated)
    if (ok) {
      setPersons(updated)
      setAddingNew(false)
      setNewDraft(blankPickupPerson())
    }
  }

  async function handleDelete(key: string) {
    const updated = persons.filter((p) => p._key !== key)
    const ok = await commitSave(updated)
    if (ok) setPersons(updated)
  }

  function startEdit(person: EditablePickupPerson) {
    setAddingNew(false)
    setFormError(null)
    setEditingKey(person._key)
    setEditDraft({ ...person })
  }

  function startAdd() {
    setEditingKey(null)
    setEditDraft(null)
    setFormError(null)
    setNewDraft(blankPickupPerson())
    setAddingNew(true)
  }

  const showPlanDates = persons.length > 0 || addingNew

  return (
    <div className="flex flex-col gap-3">
      {effectiveUntil && editingKey === null && !addingNew && (
        <p className="flex items-center gap-1.5 text-xs font-bold text-[var(--sf-soft)]">
          <Clock className="h-3.5 w-3.5" aria-hidden="true" />
          Effective until: {effectiveUntil}
        </p>
      )}

      {showPlanDates && (
        <div className="grid grid-cols-1 gap-3 min-[420px]:grid-cols-2">
          <div>
            <label htmlFor={`${idBase}-req`} className="mb-1 block text-xs font-extrabold text-[var(--sf-soft)]">
              Date of request
            </label>
            <input
              id={`${idBase}-req`}
              type="date"
              value={dateOfRequest}
              onChange={(e) => setDateOfRequest(e.target.value)}
              disabled={saving || editingKey !== null}
              className={`${inputCls} !min-h-11 !py-2 !text-sm`}
            />
          </div>
          <div>
            <label htmlFor={`${idBase}-until`} className="mb-1 block text-xs font-extrabold text-[var(--sf-soft)]">
              Effective until
            </label>
            <input
              id={`${idBase}-until`}
              type="date"
              value={effectiveUntil}
              onChange={(e) => setEffectiveUntil(e.target.value)}
              disabled={saving || editingKey !== null}
              className={`${inputCls} !min-h-11 !py-2 !text-sm`}
            />
          </div>
        </div>
      )}

      {persons.length === 0 && !addingNew && (
        <p className="text-sm font-semibold text-[var(--sf-soft)]">No authorized pickup persons on file.</p>
      )}

      {persons.map((p) => (
        <div key={p._key}>
          {editingKey === p._key && editDraft ? (
            <div className="rounded-[18px] bg-[var(--sf-cream)] p-3.5">
              <PickupPersonForm
                variant="compact"
                person={editDraft}
                onChange={(field, value) =>
                  setEditDraft((prev) => (prev ? { ...prev, [field]: value } : prev))
                }
                onCancel={() => {
                  setEditingKey(null)
                  setEditDraft(null)
                  setFormError(null)
                }}
                onSave={handleSaveEdit}
                saving={saving}
                error={formError}
              />
            </div>
          ) : (
            <div className="rounded-[18px] bg-[var(--sf-cream)] py-2.5 pl-4 pr-1.5">
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0 flex-1 pt-1">
                  <p className="text-sm font-extrabold">
                    {p.fullName}
                    <span className="ml-2 text-xs font-bold text-[var(--sf-sage-deep)]">{p.relationship}</span>
                  </p>
                  <div className="mt-1 flex flex-col gap-0.5 text-xs font-semibold text-[var(--sf-soft)]">
                    {p.phone && <span>{p.phone}</span>}
                    {p.email && <span className="break-all">{p.email}</span>}
                    {p.vehicleInfo && (
                      <span className="flex items-center gap-1.5">
                        <Car className="h-3.5 w-3.5" aria-hidden="true" />
                        {p.vehicleInfo}
                        {p.licensePlateState ? ` · ${p.licensePlateState}` : ''}
                      </span>
                    )}
                  </div>
                </div>
                <div className="flex shrink-0">
                  <IconButton label={`Edit ${p.fullName}`} onClick={() => startEdit(p)} disabled={saving || addingNew}>
                    <PencilIcon />
                  </IconButton>
                  <IconButton label={`Remove ${p.fullName}`} tone="coral" onClick={() => setPendingRemove(p)} disabled={saving || addingNew}>
                    <TrashIcon />
                  </IconButton>
                </div>
              </div>
            </div>
          )}
        </div>
      ))}

      {addingNew && (
        <div className="rounded-[18px] bg-[var(--sf-cream)] p-3.5">
          <p className="mb-2 text-xs font-extrabold text-[var(--sf-soft)]">NEW PERSON</p>
          <PickupPersonForm
            variant="compact"
            person={newDraft}
            onChange={(field, value) => setNewDraft((prev) => ({ ...prev, [field]: value }))}
            onCancel={() => {
              setAddingNew(false)
              setFormError(null)
            }}
            onSave={handleSaveNew}
            saving={saving}
            error={formError}
          />
        </div>
      )}

      {!addingNew && editingKey === null && (
        <button type="button" onClick={startAdd} disabled={saving} className={`${linkSoft} inline-flex items-center gap-1.5 self-start`}>
          <Plus className="h-4 w-4" aria-hidden="true" />
          Add person
        </button>
      )}

      <AdminConfirm
        open={!!pendingRemove}
        onClose={() => setPendingRemove(null)}
        onConfirm={() => {
          const key = pendingRemove?._key
          setPendingRemove(null)
          if (key) void handleDelete(key)
        }}
        title={`Remove ${pendingRemove?.fullName ?? 'this person'}?`}
        body="They will no longer be on this student's authorized pickup list."
        confirmLabel="Remove"
      />
    </div>
  )
}
