'use client'

import { useState, useTransition } from 'react'
import AdminSheet from '../_garden/AdminSheet'
import { useNotify } from '../_garden/feedback'
import { TextField, TextArea } from '@/app/parent/_garden/fields'
import { btnGhostSm, btnSageSm } from '@/app/parent/_garden/ui'
import { addAdminRsvp } from '../../actions/addAdminRsvp'
import type { OpenHouseRsvp } from './page'

interface AddRsvpSidebarProps {
  isOpen: boolean
  onClose: () => void
  onRsvpAdded: (rsvp: OpenHouseRsvp) => void
}

const defaultForm = {
  name: '',
  email: '',
  phone: '',
  adults_attending: '1',
  children_attending: '0',
  notes: '',
}

export function AddRsvpSidebar({ isOpen, onClose, onRsvpAdded }: AddRsvpSidebarProps) {
  const [form, setForm] = useState(defaultForm)
  const [errors, setErrors] = useState<Record<string, string>>({})
  const [serverError, setServerError] = useState('')
  const [isPending, startTransition] = useTransition()
  const notify = useNotify()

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
    if (!form.name.trim()) newErrors.name = 'Name is required'
    if (!form.email.trim()) newErrors.email = 'Email is required'
    else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(form.email)) newErrors.email = 'Please enter a valid email'
    if (!form.adults_attending) newErrors.adults_attending = 'Adults attending is required'
    else if (isNaN(Number(form.adults_attending)) || Number(form.adults_attending) < 1 || Number(form.adults_attending) > 10)
      newErrors.adults_attending = 'Must be between 1 and 10'
    if (form.children_attending === '') newErrors.children_attending = 'Children attending is required'
    else if (isNaN(Number(form.children_attending)) || Number(form.children_attending) < 0 || Number(form.children_attending) > 10)
      newErrors.children_attending = 'Must be between 0 and 10'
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
      const result = await addAdminRsvp({
        name: form.name,
        email: form.email,
        phone: form.phone || undefined,
        adults_attending: Number(form.adults_attending),
        children_attending: Number(form.children_attending),
        notes: form.notes || undefined,
      })

      if (!result.success || !result.rsvp) {
        setServerError(result.message)
        notify({ error: result.message }, {
          success: '',
          error: `Couldn't add RSVP · ${form.name.trim()}`,
        })
        return
      }

      notify({}, { success: `RSVP added · ${result.rsvp.name}`, error: '' })

      onRsvpAdded(result.rsvp)
      handleClose()
    })
  }

  const set = (key: keyof typeof defaultForm) => (v: string) => setForm(f => ({ ...f, [key]: v }))

  return (
    <AdminSheet
      isOpen={isOpen}
      onClose={handleClose}
      title="Add RSVP"
      icon="🎟️"
      footer={
        <div className="flex gap-3">
          <button type="button" onClick={handleClose} disabled={isPending} className={`${btnGhostSm} min-h-[52px] flex-1`}>
            Cancel
          </button>
          <button type="submit" form="add-open-house-rsvp" disabled={isPending} className={`${btnSageSm} min-h-[52px] flex-1`}>
            {isPending ? 'Adding...' : 'Add RSVP'}
          </button>
        </div>
      }
    >
      <form id="add-open-house-rsvp" onSubmit={handleSubmit} noValidate className="flex flex-col gap-4 rounded-[24px] bg-white p-4 ring-1 ring-[var(--sf-ink)]/[0.06] sm:p-5">
        <TextField label="Name *" value={form.name} onChange={set('name')} error={errors.name} placeholder="Jane Smith" autoComplete="off" />
        <TextField label="Email *" type="email" value={form.email} onChange={set('email')} error={errors.email} placeholder="jane@example.com" autoComplete="off" />
        <TextField label="Phone" type="tel" value={form.phone} onChange={set('phone')} error={errors.phone} placeholder="(555) 000-0000" autoComplete="off" />
        <div className="grid grid-cols-2 gap-3">
          <TextField label="Adults Attending *" type="number" min={1} max={10} inputMode="numeric" value={form.adults_attending} onChange={set('adults_attending')} error={errors.adults_attending} />
          <TextField label="Children Attending *" type="number" min={0} max={10} inputMode="numeric" value={form.children_attending} onChange={set('children_attending')} error={errors.children_attending} />
        </div>
        <TextArea label="Notes" value={form.notes} onChange={set('notes')} placeholder="Any additional notes..." />

        {serverError && (
          <p role="alert" className="text-sm font-bold text-[var(--sf-coral-deep)]">{serverError}</p>
        )}
      </form>
    </AdminSheet>
  )
}
