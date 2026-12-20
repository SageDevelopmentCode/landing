'use client'

import { useMemo, useState } from 'react'
import { DataTable, type DataColumn } from '../_garden/table'
import { EmptyState } from '@/app/parent/_garden/states'
import type { PaystubWithTeacher } from '@/app/actions/paystubs'
import { fmtDate, fmtMoney, formatHours, StatusBadge } from './PayrollClient'

interface Props {
  paystubs: PaystubWithTeacher[]
}

export function PayPeriodHoursTab({ paystubs }: Props) {
  const periods = useMemo(() => {
    const map = new Map<string, {
      key: string
      period_start: string
      period_end: string
      rows: PaystubWithTeacher[]
    }>()

    for (const s of paystubs) {
      const key = `${s.period_start}|${s.period_end}`
      if (!map.has(key)) {
        map.set(key, { key, period_start: s.period_start, period_end: s.period_end, rows: [] })
      }
      map.get(key)!.rows.push(s)
    }

    return Array.from(map.values())
      .sort((a, b) => b.period_start.localeCompare(a.period_start))
  }, [paystubs])

  const [selectedKey, setSelectedKey] = useState<string | null>(() => periods[0]?.key ?? null)

  const selectedPeriod = periods.find((p) => p.key === selectedKey) ?? null

  const sortedRows = useMemo(
    () =>
      selectedPeriod
        ? [...selectedPeriod.rows].sort((a, b) =>
            (a.teacher_name ?? '').localeCompare(b.teacher_name ?? '')
          )
        : [],
    [selectedPeriod]
  )

  const periodTotals = useMemo(
    () => ({
      hours: sortedRows.reduce((s, r) => s + r.total_hours, 0),
      gross: sortedRows.reduce((s, r) => s + r.gross_pay, 0),
    }),
    [sortedRows]
  )

  if (periods.length === 0) {
    return <EmptyState emoji="🗓️" title="No pay period data found." />
  }

  const columns: DataColumn<PaystubWithTeacher>[] = [
    { key: 'teacher', label: 'Teacher', render: (row) => <span className="font-bold">{row.teacher_name ?? '—'}</span> },
    { key: 'hours', label: 'Hours', width: '14%', render: (row) => <span className="tabular-nums">{formatHours(row.total_hours)}</span> },
    { key: 'rate', label: 'Rate', width: '14%', render: (row) => <span className="tabular-nums text-[var(--sf-soft)]">${row.hourly_rate_snapshot}/hr</span> },
    { key: 'gross', label: 'Gross Pay', width: '16%', render: (row) => <span className="font-extrabold tabular-nums">{fmtMoney(row.gross_pay)}</span> },
    { key: 'status', label: 'Status', width: '14%', render: (row) => <StatusBadge status={row.status} /> },
  ]

  return (
    <div className="flex flex-col gap-4 lg:min-h-[400px] lg:flex-row">
      {/* Left panel — period selector */}
      <div
        role="listbox"
        aria-label="Pay periods"
        className="-mx-4 flex shrink-0 snap-x gap-2 overflow-x-auto px-4 pb-1 lg:mx-0 lg:max-h-[600px] lg:w-[220px] lg:flex-col lg:gap-1.5 lg:overflow-x-visible lg:overflow-y-auto lg:px-0 lg:pb-0"
      >
        {periods.map((p) => {
          const active = p.key === selectedKey
          return (
            <button
              key={p.key}
              type="button"
              role="option"
              aria-selected={active}
              onClick={() => setSelectedKey(p.key)}
              className={`w-[170px] shrink-0 snap-start rounded-[18px] px-3.5 py-2.5 text-left transition focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-[var(--sf-sky)] lg:w-full cursor-pointer ${
                active
                  ? 'bg-[var(--sf-mint)] text-[var(--sf-sage-deep)]'
                  : 'bg-white text-[var(--sf-ink)] shadow-[0_3px_0_0_rgba(43,42,38,0.06)] ring-1 ring-[var(--sf-ink)]/[0.06] hover:bg-[var(--sf-cream)]'
              }`}
            >
              <p className="text-sm font-extrabold">{fmtDate(p.period_start)}</p>
              <p className={`text-xs font-semibold ${active ? '' : 'text-[var(--sf-soft)]'}`}>→ {fmtDate(p.period_end)}</p>
              <p className={`mt-0.5 text-[11px] font-bold ${active ? '' : 'text-[var(--sf-soft)]'}`}>
                {p.rows.length} teacher{p.rows.length !== 1 ? 's' : ''}
              </p>
            </button>
          )
        })}
      </div>

      {/* Right panel — hours table */}
      <div className="flex min-w-0 flex-1 flex-col gap-3">
        {selectedPeriod ? (
          <>
            <DataTable
              caption={`Hours · ${fmtDate(selectedPeriod.period_start)} – ${fmtDate(selectedPeriod.period_end)}`}
              columns={columns}
              rows={sortedRows}
              rowKey={(row) => row.id}
              rowLabel={(row) => row.teacher_name ?? '—'}
              renderCard={(row) => (
                <span className="flex min-w-0 flex-col gap-1.5">
                  <span className="flex min-w-0 items-start justify-between gap-3">
                    <span className="block truncate text-[15px] font-extrabold">{row.teacher_name ?? '—'}</span>
                    <span className="shrink-0 text-[15px] font-extrabold tabular-nums">{fmtMoney(row.gross_pay)}</span>
                  </span>
                  <span className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs font-bold text-[var(--sf-soft)]">
                    <StatusBadge status={row.status} />
                    <span>{formatHours(row.total_hours)} · ${row.hourly_rate_snapshot}/hr</span>
                  </span>
                </span>
              )}
            />

            {/* Totals footer */}
            <div className="flex flex-wrap justify-end gap-x-6 gap-y-1 rounded-[18px] bg-[var(--sf-mint)]/50 px-4 py-3 text-sm">
              <span className="text-[var(--sf-soft)]">
                Total hours:{' '}
                <span className="font-extrabold tabular-nums text-[var(--sf-ink)]">
                  {formatHours(periodTotals.hours)}
                </span>
              </span>
              <span className="text-[var(--sf-soft)]">
                Total gross:{' '}
                <span className="font-extrabold tabular-nums text-[var(--sf-ink)]">
                  {fmtMoney(periodTotals.gross)}
                </span>
              </span>
            </div>
          </>
        ) : (
          <EmptyState emoji="🗓️" title="Select a pay period." />
        )}
      </div>
    </div>
  )
}
