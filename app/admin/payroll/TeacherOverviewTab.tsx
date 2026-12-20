'use client'

import { useMemo } from 'react'
import { StatusPill } from '../_garden/status'
import { PersonAvatar } from '../_garden/avatar'
import { EmptyState } from '@/app/parent/_garden/states'
import type { PaystubWithTeacher } from '@/app/actions/paystubs'
import { fmtMoney, formatHours, type TeacherRate } from './PayrollClient'

interface Props {
  paystubs: PaystubWithTeacher[]
  teachers: TeacherRate[]
}

export function TeacherOverviewTab({ paystubs, teachers }: Props) {
  const teacherStats = useMemo(() => {
    const map = new Map<string, {
      teacher_id: string
      teacher_name: string | null
      teacher_email: string
      totalPaidGross: number
      totalPaidHours: number
      pendingGross: number
      pendingCount: number
      currentRate: number | null
    }>()

    for (const t of teachers) {
      map.set(t.id, {
        teacher_id: t.id,
        teacher_name: t.full_name,
        teacher_email: t.email,
        totalPaidGross: 0,
        totalPaidHours: 0,
        pendingGross: 0,
        pendingCount: 0,
        currentRate: t.hourly_rate,
      })
    }

    for (const s of paystubs) {
      const entry = map.get(s.teacher_id)
      if (!entry) continue
      if (s.status === 'paid') {
        entry.totalPaidGross += s.gross_pay
        entry.totalPaidHours += s.total_hours
      } else {
        entry.pendingGross += s.gross_pay
        entry.pendingCount += 1
      }
    }

    return Array.from(map.values()).sort((a, b) => {
      if (b.pendingCount !== a.pendingCount) return b.pendingCount - a.pendingCount
      return (a.teacher_name ?? '').localeCompare(b.teacher_name ?? '')
    })
  }, [paystubs, teachers])

  if (teacherStats.length === 0) {
    return <EmptyState emoji="🧑‍🏫" title="No teacher data found." />
  }

  return (
    <ul className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
      {teacherStats.map((t) => (
        <li
          key={t.teacher_id}
          className="flex flex-col gap-3 rounded-[24px] bg-white p-4 shadow-[0_4px_0_0_rgba(43,42,38,0.06)] ring-1 ring-[var(--sf-ink)]/[0.06]"
        >
          {/* Header */}
          <div className="flex items-start justify-between gap-2">
            <div className="flex min-w-0 items-center gap-2.5">
              <PersonAvatar id={t.teacher_id} name={t.teacher_name ?? t.teacher_email} />
              <div className="min-w-0">
                <p className="truncate text-[15px] font-extrabold">{t.teacher_name ?? '—'}</p>
                <p className="truncate text-sm font-semibold text-[var(--sf-soft)]">{t.teacher_email}</p>
              </div>
            </div>
            {t.pendingCount > 0 ? (
              <StatusPill tint="butter" size="xs" className="shrink-0 whitespace-nowrap">
                {t.pendingCount} pending
              </StatusPill>
            ) : (
              <span className="shrink-0 whitespace-nowrap rounded-full px-2.5 py-1 text-xs font-bold text-[var(--sf-soft)] ring-1 ring-[var(--sf-ink)]/10">
                All clear
              </span>
            )}
          </div>

          {/* Stats */}
          <dl className="flex flex-col divide-y divide-[var(--sf-ink)]/[0.06] overflow-hidden rounded-[16px] bg-[var(--sf-cream)] text-sm">
            {[
              { label: 'Total Paid', value: fmtMoney(t.totalPaidGross), highlight: false },
              { label: 'Hours Paid', value: formatHours(t.totalPaidHours), highlight: false },
              {
                label: 'Awaiting Payment',
                value: fmtMoney(t.pendingGross),
                highlight: t.pendingGross > 0,
              },
              {
                label: 'Current Rate',
                value: t.currentRate != null ? `$${t.currentRate}/hr` : '—',
                highlight: false,
              },
            ].map(({ label, value, highlight }) => (
              <div
                key={label}
                className={`flex items-center justify-between gap-3 px-3.5 py-2 ${highlight ? 'bg-[var(--sf-butter)]/60' : ''}`}
              >
                <dt className="text-[var(--sf-soft)]">{label}</dt>
                <dd className={`font-extrabold tabular-nums ${highlight ? 'text-[#7a5c00]' : ''}`}>{value}</dd>
              </div>
            ))}
          </dl>
        </li>
      ))}
    </ul>
  )
}
