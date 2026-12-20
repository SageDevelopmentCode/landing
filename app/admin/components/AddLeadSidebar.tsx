'use client'

import { useId, useState, useTransition } from 'react'
import { useToast } from '@/app/_garden/toast'
import { FieldLabel, InlineError, SelectField, TextArea, TextField, inputCls } from '@/app/parent/_garden/fields'
import { Spinner, btnGhostSm, btnSageSm } from '@/app/parent/_garden/ui'
import AdminSheet from '../_garden/AdminSheet'
import { allLeadStatuses, leadStatusLabels, LeadStatus } from '../../types/lead-status'
import { addAdminLead } from '../../actions/addAdminLead'

type WaitlistLead = {
  id: string
  type: 'waitlist'
  parent_name: string
  email: string
  phone: string
  child_name: string
  child_age: number | null
  preferred_start_date: string | null
  status: LeadStatus
  created_at: string
  notes?: string | null
}

interface AddLeadSidebarProps {
  isOpen: boolean
  onClose: () => void
  onLeadAdded: (newLead: WaitlistLead) => void
}

const defaultForm = {
  parentName: '',
  email: '',
  phone: '',
  childName: '',
  childAge: '',
  programInterest: '' as '' | 'school-year-2026' | 'homeschool_drop_in' | 'summer-2027' | 'school-year-2027-2028',
  specialInterests: '',
  status: 'new_inquiry' as LeadStatus,
}

const PROGRAM_OPTIONS = [
  { value: 'school-year-2026', label: 'School Year 2026-2027' },
  { value: 'homeschool_drop_in', label: 'Homeschool Drop-in' },
  { value: 'summer-2027', label: 'Summer 2027' },
  { value: 'school-year-2027-2028', label: 'School Year 2027-2028' },
]

export function AddLeadSidebar({ isOpen, onClose, onLeadAdded }: AddLeadSidebarProps) {
  const [form, setForm] = useState(defaultForm)
  const [errors, setErrors] = useState<Record<string, string>>({})
  const [serverError, setServerError] = useState('')
  const [isPending, startTransition] = useTransition()
  const toast = useToast()
  const formId = useId()
  const statusId = useId()

  const resetForm = () => {
    setForm(defaultForm)
    setErrors({})
    setServerError('')
  }

  const handleClose = () => {
    resetForm()
    onClose()
  }

  const validate = () => {
    const newErrors: Record<string, string> = {}
    if (!form.parentName.trim()) newErrors.parentName = 'Parent name is required'
    if (!form.email.trim()) newErrors.email = 'Email is required'
    else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(form.email)) newErrors.email = 'Please enter a valid email'
    if (!form.childName.trim()) newErrors.childName = 'Child name is required'
    if (!form.childAge) newErrors.childAge = 'Child age is required'
    else if (isNaN(Number(form.childAge)) || Number(form.childAge) < 1 || Number(form.childAge) > 18)
      newErrors.childAge = 'Age must be between 1 and 18'
    if (!form.programInterest) newErrors.programInterest = 'Please select a program'
    return newErrors
  }

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault()
    const validationErrors = validate()
    if (Object.keys(validationErrors).length > 0) {
      setErrors(validationErrors)
      return
    }
    setErrors({})
    setServerError('')

    startTransition(async () => {
      const result = await addAdminLead({
        parentName: form.parentName,
        email: form.email,
        phone: form.phone || undefined,
        childName: form.childName,
        childAge: Number(form.childAge),
        programInterest: form.programInterest as 'school-year-2026' | 'homeschool_drop_in' | 'summer-2027' | 'school-year-2027-2028',
        specialInterests: form.specialInterests || undefined,
        status: form.status,
      })

      if (!result.success || !result.leadId) {
        setServerError(result.message)
        toast.show({ tone: 'error', title: "Couldn't add the lead", message: result.message })
        return
      }

      const newLead: WaitlistLead = {
        id: result.leadId,
        type: 'waitlist',
        parent_name: form.parentName,
        email: form.email,
        phone: form.phone,
        child_name: form.childName,
        child_age: Number(form.childAge),
        preferred_start_date: null,
        status: form.status,
        created_at: new Date().toISOString(),
        notes: form.specialInterests || null,
      }

      toast.show({ tone: 'success', title: `Lead added · ${form.parentName}`, message: leadStatusLabels[form.status] })
      onLeadAdded(newLead)
      handleClose()
    })
  }

  const set = <K extends keyof typeof defaultForm>(key: K) => (v: string) =>
    setForm((f) => ({ ...f, [key]: v as (typeof defaultForm)[K] }))

  return (
    <AdminSheet
      isOpen={isOpen}
      onClose={handleClose}
      title="Add Lead"
      icon="🌱"
      note="Adds a waitlist submission"
      footer={
        <div className="flex gap-2.5">
          <button type="button" onClick={handleClose} disabled={isPending} className={`${btnGhostSm} min-h-12 flex-1`}>
            Cancel
          </button>
          <button type="submit" form={formId} disabled={isPending} aria-busy={isPending || undefined} className={`${btnSageSm} min-h-12 flex-1`}>
            {isPending ? <Spinner /> : null}
            {isPending ? 'Adding...' : 'Add Lead'}
          </button>
        </div>
      }
    >
      <form id={formId} onSubmit={handleSubmit} noValidate className="flex flex-col gap-4 pb-2">
        <TextField
          label="Parent / Guardian Name"
          required
          value={form.parentName}
          onChange={set('parentName')}
          placeholder="Jane Smith"
          error={errors.parentName}
          autoComplete="off"
        />
        <TextField
          label="Email"
          required
          type="email"
          value={form.email}
          onChange={set('email')}
          placeholder="jane@example.com"
          error={errors.email}
          autoComplete="off"
        />
        <TextField
          label="Phone"
          type="tel"
          value={form.phone}
          onChange={set('phone')}
          placeholder="(555) 000-0000"
          autoComplete="off"
        />
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-[1fr_8rem]">
          <TextField
            label="Child Name"
            required
            value={form.childName}
            onChange={set('childName')}
            placeholder="Alex Smith"
            error={errors.childName}
            autoComplete="off"
          />
          <TextField
            label="Child Age"
            required
            type="number"
            inputMode="numeric"
            min={1}
            max={18}
            value={form.childAge}
            onChange={set('childAge')}
            placeholder="5"
            error={errors.childAge}
          />
        </div>
        <SelectField
          label="Program Interest"
          required
          value={form.programInterest}
          onChange={set('programInterest')}
          options={PROGRAM_OPTIONS}
          placeholder="Select a program..."
          error={errors.programInterest}
        />
        <TextArea
          label="Special Interests / Notes"
          value={form.specialInterests}
          onChange={set('specialInterests')}
          placeholder="Any special interests or notes..."
        />
        <div>
          <FieldLabel htmlFor={statusId}>Status</FieldLabel>
          <select
            id={statusId}
            value={form.status}
            onChange={(e) => setForm((f) => ({ ...f, status: e.target.value as LeadStatus }))}
            className={`${inputCls} cursor-pointer`}
          >
            {allLeadStatuses.map((s) => (
              <option key={s} value={s}>
                {leadStatusLabels[s]}
              </option>
            ))}
          </select>
        </div>
        <InlineError>{serverError}</InlineError>
      </form>
    </AdminSheet>
  )
}
