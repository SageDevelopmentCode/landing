'use client'

import { useState } from 'react'
import { Check, Hash, Save, Shuffle } from 'lucide-react'
import { DataTable, type DataColumn } from '../_garden/table'
import { useNotify } from '../_garden/feedback'
import { IconButton, inputCls } from '@/app/parent/_garden/fields'
import { Spinner, btnGhostSm, btnSageSm, linkSoft } from '@/app/parent/_garden/ui'
import { setEmployeeCode } from '@/app/actions/timeclock'
import type { TeacherRate } from './PayrollClient'

export type TeacherWithCode = TeacherRate & { employee_code: string | null }

function randomFiveDigitCode(): string {
  return String(Math.floor(Math.random() * 90000) + 10000)
}

export function EmployeeCodesTab({ teachers: initial }: { teachers: TeacherWithCode[] }) {
  const [teachers, setTeachers] = useState(initial)
  const [codes, setCodes] = useState<Record<string, string>>(
    Object.fromEntries(initial.map((t) => [t.id, t.employee_code ?? '']))
  )
  const [saving, setSaving] = useState<Record<string, boolean>>({})
  const [saved, setSaved] = useState<Record<string, boolean>>({})
  const [errors, setErrors] = useState<Record<string, string>>({})
  const notify = useNotify()

  function generateCode(teacherId: string) {
    const used = new Set(Object.values(codes).filter((c) => c.length === 5))
    let code: string
    do {
      code = randomFiveDigitCode()
    } while (used.has(code))
    setCodes((c) => ({ ...c, [teacherId]: code }))
    setErrors((e) => ({ ...e, [teacherId]: '' }))
  }

  async function handleSave(teacherId: string) {
    const code = codes[teacherId]?.trim()
    if (!/^\d{5}$/.test(code)) {
      setErrors((e) => ({ ...e, [teacherId]: 'Must be exactly 5 digits' }))
      return
    }
    setErrors((e) => ({ ...e, [teacherId]: '' }))
    setSaving((s) => ({ ...s, [teacherId]: true }))
    const result = await setEmployeeCode(teacherId, code)
    setSaving((s) => ({ ...s, [teacherId]: false }))
    const name = teachers.find((t) => t.id === teacherId)?.full_name ?? 'Teacher'
    notify(result, {
      success: `Employee code saved · ${name}`,
      error: `Couldn't save code · ${name}`,
      retry: () => handleSave(teacherId),
    })
    if (result.error) {
      setErrors((e) => ({ ...e, [teacherId]: result.error! }))
    } else {
      setSaved((s) => ({ ...s, [teacherId]: true }))
      setTeachers((prev) => prev.map((t) => t.id === teacherId ? { ...t, employee_code: code } : t))
      setTimeout(() => setSaved((s) => ({ ...s, [teacherId]: false })), 2000)
    }
  }

  const codeInput = (t: TeacherWithCode) => (
    <span className="flex flex-wrap items-center gap-2" data-row-stop>
      <input
        type="text"
        inputMode="numeric"
        maxLength={5}
        value={codes[t.id] ?? ''}
        onChange={(e) => {
          const val = e.target.value.replace(/\D/g, '').slice(0, 5)
          setCodes((c) => ({ ...c, [t.id]: val }))
          setErrors((err) => ({ ...err, [t.id]: '' }))
        }}
        onKeyDown={(e) => {
          if (e.key === 'Enter') handleSave(t.id)
        }}
        placeholder="5 digits"
        aria-label={`Employee code · ${t.full_name ?? t.email}`}
        aria-invalid={!!errors[t.id] || undefined}
        className={`${inputCls} !w-28 font-mono tracking-widest`}
      />
      <IconButton label={`Generate random code · ${t.full_name ?? t.email}`} onClick={() => generateCode(t.id)}>
        <Shuffle className="h-4 w-4" aria-hidden="true" />
      </IconButton>
      {errors[t.id] && (
        <span role="alert" className="text-xs font-bold text-[var(--sf-coral-deep)]">{errors[t.id]}</span>
      )}
    </span>
  )

  const saveButton = (t: TeacherWithCode) => (
    <button
      type="button"
      onClick={() => handleSave(t.id)}
      disabled={saving[t.id]}
      data-row-stop
      className={saved[t.id] ? btnGhostSm : btnSageSm}
    >
      {saving[t.id] ? <Spinner /> : saved[t.id] ? <Check className="h-4 w-4" aria-hidden="true" /> : <Save className="h-4 w-4" aria-hidden="true" />}
      {saving[t.id] ? 'Saving…' : saved[t.id] ? 'Saved' : 'Save'}
    </button>
  )

  const columns: DataColumn<TeacherWithCode>[] = [
    { key: 'teacher', label: 'Teacher', width: '24%', render: (t) => <span className="font-bold">{t.full_name ?? '—'}</span> },
    { key: 'email', label: 'Email', render: (t) => <span className="block truncate text-[var(--sf-soft)]">{t.email}</span> },
    { key: 'code', label: 'Employee Code', width: '34%', render: codeInput },
    { key: 'save', label: 'Save', hideLabel: true, width: '120px', render: saveButton },
  ]

  return (
    <div className="flex flex-col gap-3">
      <div className="flex items-start gap-2 px-1">
        <Hash className="mt-0.5 h-4 w-4 shrink-0 text-[var(--sf-soft)]" aria-hidden="true" />
        <p className="text-sm text-[var(--sf-soft)]">
          Assign a 5-digit PIN to each employee. They use this code to clock in on the{' '}
          <a href="/timeclock" target="_blank" className={`${linkSoft} !min-h-0 !px-0 underline`}>
            /timeclock
          </a>{' '}
          kiosk page.
        </p>
      </div>

      <DataTable
        caption="Employee codes"
        columns={columns}
        rows={teachers}
        rowKey={(t) => t.id}
        rowLabel={(t) => t.full_name ?? t.email}
        renderCard={(t) => (
          <span className="flex min-w-0 flex-col gap-2.5">
            <span className="min-w-0">
              <span className="block truncate text-[15px] font-extrabold">{t.full_name ?? '—'}</span>
              <span className="block truncate text-sm font-semibold text-[var(--sf-soft)]">{t.email}</span>
            </span>
            <span className="flex flex-wrap items-center justify-between gap-2">
              {codeInput(t)}
              {saveButton(t)}
            </span>
          </span>
        )}
      />
    </div>
  )
}
