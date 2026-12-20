'use client'

import { useId } from 'react'
import { Check, Loader2, X } from 'lucide-react'
import type { PickupPersonEntry } from '@/app/actions/saveAuthorizedPickup'
import { formatPhone } from '@/app/utils/formatPhone'
import { validatePickupPersonEntry } from '@/app/lib/authorizedPickupValidation'

export type EditablePickupPerson = PickupPersonEntry & { _key: string }

export function blankPickupPerson(): EditablePickupPerson {
  return {
    _key: Math.random().toString(36).slice(2),
    fullName: '',
    relationship: '',
    phone: '',
    email: '',
    dlStateIdNumber: '',
    vehicleInfo: '',
    licensePlateState: '',
  }
}

export function pickupPersonRowToEditable(row: {
  id: string
  full_name: string | null
  relationship: string | null
  phone: string | null
  email: string | null
  dl_state_id_number: string | null
  vehicle_info: string | null
  license_plate_state: string | null
}): EditablePickupPerson {
  return {
    _key: row.id,
    fullName: row.full_name ?? '',
    relationship: row.relationship ?? '',
    phone: row.phone ?? '',
    email: row.email ?? '',
    dlStateIdNumber: row.dl_state_id_number ?? '',
    vehicleInfo: row.vehicle_info ?? '',
    licensePlateState: row.license_plate_state ?? '',
  }
}

export { validatePickupPersonEntry }

export function editableToPickupEntries(
  persons: EditablePickupPerson[]
): PickupPersonEntry[] {
  return persons.map(({ _key: _k, ...p }) => p)
}

type PickupPersonFormProps = {
  person: EditablePickupPerson
  onChange: (field: keyof PickupPersonEntry, value: string) => void
  onCancel: () => void
  onSave: () => void
  saving: boolean
  error: string | null
  /** Tailwind-style inputs (parent portal). Omit for compact admin sidebar styling. */
  variant?: 'default' | 'compact'
}

export function PickupPersonForm({
  person,
  onChange,
  onCancel,
  onSave,
  saving,
  error,
  variant = 'default',
}: PickupPersonFormProps) {
  if (variant === 'compact') {
    return (
      <CompactPickupPersonForm
        person={person}
        onChange={onChange}
        onCancel={onCancel}
        onSave={onSave}
        saving={saving}
        error={error}
      />
    )
  }

  const inputCls =
    'w-full text-sm font-body text-gray-800 border border-gray-200 rounded-lg px-3 py-2 focus:outline-none focus:border-[#4a7c59] focus:ring-1 focus:ring-[#4a7c59]'
  const labelCls =
    'block text-xs font-body text-gray-400 uppercase tracking-wide mb-1'

  return (
    <div className="space-y-3">
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <div>
          <label className={labelCls}>
            Full Name <span className="text-red-400">*</span>
          </label>
          <input
            className={inputCls}
            value={person.fullName}
            onChange={(e) => onChange('fullName', e.target.value)}
            placeholder="Jane Smith"
          />
        </div>
        <div>
          <label className={labelCls}>
            Relationship <span className="text-red-400">*</span>
          </label>
          <input
            className={inputCls}
            value={person.relationship}
            onChange={(e) => onChange('relationship', e.target.value)}
            placeholder="Aunt"
          />
        </div>
        <div>
          <label className={labelCls}>
            Phone <span className="text-red-400">*</span>
          </label>
          <input
            className={inputCls}
            value={person.phone}
            onChange={(e) => onChange('phone', formatPhone(e.target.value))}
            placeholder="(555) 000-0000"
          />
        </div>
        <div>
          <label className={labelCls}>Email</label>
          <input
            className={inputCls}
            value={person.email}
            onChange={(e) => onChange('email', e.target.value)}
            placeholder="optional"
          />
        </div>
        <div>
          <label className={labelCls}>DL / State ID</label>
          <input
            className={inputCls}
            value={person.dlStateIdNumber}
            onChange={(e) => onChange('dlStateIdNumber', e.target.value)}
            placeholder="optional"
          />
        </div>
        <div>
          <label className={labelCls}>Vehicle Info</label>
          <input
            className={inputCls}
            value={person.vehicleInfo}
            onChange={(e) => onChange('vehicleInfo', e.target.value)}
            placeholder="optional"
          />
        </div>
        <div>
          <label className={labelCls}>License Plate State</label>
          <input
            className={inputCls}
            value={person.licensePlateState}
            onChange={(e) => onChange('licensePlateState', e.target.value)}
            placeholder="optional"
          />
        </div>
      </div>
      {error && <p className="text-xs text-red-500">{error}</p>}
      <div className="flex gap-2 pt-1">
        <button
          type="button"
          onClick={onSave}
          disabled={saving}
          className="flex items-center gap-1.5 px-4 py-1.5 bg-[#4a7c59] text-white text-sm rounded-full font-semibold disabled:opacity-50 cursor-pointer hover:bg-[#3d6b4a] transition-colors"
        >
          {saving ? (
            <Loader2 className="w-3.5 h-3.5 animate-spin" />
          ) : (
            <Check className="w-3.5 h-3.5" />
          )}
          Save
        </button>
        <button
          type="button"
          onClick={onCancel}
          disabled={saving}
          className="flex items-center gap-1.5 px-4 py-1.5 text-gray-500 text-sm rounded-full hover:text-gray-700 transition-colors cursor-pointer"
        >
          <X className="w-3.5 h-3.5" />
          Cancel
        </button>
      </div>
    </div>
  )
}

function CompactPickupPersonForm({
  person,
  onChange,
  onCancel,
  onSave,
  saving,
  error,
}: Omit<PickupPersonFormProps, 'variant'>) {
  const id = useId()
  const field = (key: keyof PickupPersonEntry, label: string, required = false, format?: (v: string) => string) => (
    <div>
      <label htmlFor={`${id}-${key}`} className="mb-1 block text-xs font-extrabold text-[var(--sf-soft)]">
        {label}
        {required ? (
          <>
            <span className="text-[var(--sf-coral-deep)]" aria-hidden="true"> *</span>
            <span className="sr-only"> (required)</span>
          </>
        ) : null}
      </label>
      <input
        id={`${id}-${key}`}
        className={COMPACT_INPUT}
        value={person[key]}
        onChange={(e) => onChange(key, format ? format(e.target.value) : e.target.value)}
        aria-required={required || undefined}
      />
    </div>
  )

  return (
    <div className="flex flex-col gap-3">
      <div className="grid grid-cols-1 gap-3 min-[420px]:grid-cols-2">
        {field('fullName', 'Full name', true)}
        {field('relationship', 'Relationship', true)}
        {field('phone', 'Phone', true, formatPhone)}
        {field('email', 'Email')}
        {field('dlStateIdNumber', 'DL / State ID')}
        {field('vehicleInfo', 'Vehicle')}
        {field('licensePlateState', 'Plate state')}
      </div>
      {error && (
        <p role="alert" className="text-xs font-bold text-[var(--sf-coral-deep)]">
          {error}
        </p>
      )}
      <div className="flex gap-2">
        <button type="button" onClick={onSave} disabled={saving} className={COMPACT_SAVE}>
          {saving ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" /> : null}
          {saving ? 'Saving…' : 'Save'}
        </button>
        <button type="button" onClick={onCancel} disabled={saving} className={COMPACT_CANCEL}>
          Cancel
        </button>
      </div>
    </div>
  )
}

/* Garden styling for the compact (admin sheet) variant. Kept local so this shared file has no admin imports. */
const COMPACT_INPUT =
  'w-full min-h-11 rounded-[14px] bg-white px-3.5 py-2 text-sm font-semibold text-[var(--sf-ink)] ring-2 ring-[var(--sf-ink)]/10 transition focus:outline-none focus:ring-[var(--sf-sage)] disabled:opacity-60'
const COMPACT_SAVE =
  'inline-flex min-h-11 items-center gap-1.5 rounded-full bg-[var(--sf-sage)] px-5 text-sm font-extrabold text-white shadow-[0_3px_0_0_var(--sf-sage-deep)] transition hover:-translate-y-0.5 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-[var(--sf-sky)] active:translate-y-0.5 disabled:opacity-50 cursor-pointer'
const COMPACT_CANCEL =
  'inline-flex min-h-11 items-center rounded-full bg-white px-5 text-sm font-extrabold text-[var(--sf-ink)] ring-1 ring-[var(--sf-ink)]/10 transition hover:bg-[var(--sf-cream)] focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-[var(--sf-sky)] disabled:opacity-50 cursor-pointer'
