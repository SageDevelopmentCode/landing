'use client'

import { useState, useTransition } from 'react'
import type { AdminReferral } from '../marketing/page'
import { DataTable, type DataColumn } from '../_garden/table'
import { FilterBar, FilterChips, SearchField, StatTiles } from '../_garden/filters'
import { REFERRAL_STATUS_TINT, StatusPill, tintFor } from '../_garden/status'
import { useNotify } from '../_garden/feedback'
import { btnGhostSm } from '@/app/parent/_garden/ui'

const STATUS_CONFIG: Record<string, { label: string }> = {
  pending:  { label: 'Pending' },
  applied:  { label: 'Applied' },
  enrolled: { label: 'Enrolled' },
  rewarded: { label: 'Rewarded' },
}

const STATUS_ORDER = ['pending', 'applied', 'enrolled', 'rewarded']

function StatusBadge({ status }: { status: string }) {
  const cfg = STATUS_CONFIG[status] ?? STATUS_CONFIG.pending
  return <StatusPill tint={tintFor(REFERRAL_STATUS_TINT, status, 'peach')} size="xs">{cfg.label}</StatusPill>
}

function formatDate(iso: string) {
  return new Date(iso).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })
}

interface Props {
  referrals: AdminReferral[]
  updateReferralStatus: (id: string, status: string) => Promise<void>
}

export function ReferralsClient({ referrals: initial, updateReferralStatus }: Props) {
  const [referrals, setReferrals] = useState<AdminReferral[]>(initial)
  const [search, setSearch] = useState('')
  const [filterStatus, setFilterStatus] = useState<string>('all')
  const [isPending, startTransition] = useTransition()
  const [updatingId, setUpdatingId] = useState<string | null>(null)
  const notify = useNotify()

  const filtered = referrals.filter((r) => {
    const q = search.toLowerCase()
    const matchesSearch =
      !q ||
      r.referrer_name?.toLowerCase().includes(q) ||
      r.referrer_email?.toLowerCase().includes(q) ||
      r.referred_email?.toLowerCase().includes(q) ||
      r.referred_name?.toLowerCase().includes(q)
    const matchesStatus = filterStatus === 'all' || r.status === filterStatus
    return matchesSearch && matchesStatus
  })

  function handleAdvanceStatus(referral: AdminReferral) {
    const currentIdx = STATUS_ORDER.indexOf(referral.status)
    if (currentIdx === STATUS_ORDER.length - 1) return
    const nextStatus = STATUS_ORDER[currentIdx + 1]
    const who = referral.referred_name ?? referral.referred_email ?? referral.referrer_name ?? 'referral'
    setUpdatingId(referral.id)
    startTransition(async () => {
      let ok = true
      let message: string | undefined
      try {
        await updateReferralStatus(referral.id, nextStatus)
      } catch (e) {
        ok = false
        message = e instanceof Error ? e.message : undefined
      }
      if (ok) {
        setReferrals((prev) =>
          prev.map((r) => r.id === referral.id ? { ...r, status: nextStatus } : r)
        )
      }
      setUpdatingId(null)
      notify(ok ? {} : { error: message ?? 'The status was not updated.' }, {
        success: `Marked ${STATUS_CONFIG[nextStatus].label} · ${who}`,
        error: `Couldn't update referral · ${who}`,
        retry: () => handleAdvanceStatus(referral),
      })
    })
  }

  const stats = {
    total: referrals.length,
    applied: referrals.filter((r) => r.status === 'applied').length,
    enrolled: referrals.filter((r) => r.status === 'enrolled').length,
    rewarded: referrals.filter((r) => r.status === 'rewarded').length,
  }

  const actionCell = (r: AdminReferral) => {
    const isLast = STATUS_ORDER.indexOf(r.status) === STATUS_ORDER.length - 1
    const nextLabel = !isLast ? STATUS_CONFIG[STATUS_ORDER[STATUS_ORDER.indexOf(r.status) + 1]].label : null
    const isUpdating = updatingId === r.id
    return !isLast ? (
      <button
        type="button"
        onClick={() => handleAdvanceStatus(r)}
        disabled={isUpdating || isPending}
        aria-busy={isUpdating || undefined}
        className={`${btnGhostSm} !min-h-9 whitespace-nowrap !px-3 !text-xs`}
      >
        {isUpdating ? 'Saving…' : `Mark ${nextLabel}`}
      </button>
    ) : (
      <span className="whitespace-nowrap text-xs font-bold text-[var(--sf-sage-deep)]">Gift card sent ✓</span>
    )
  }

  const person = (name: string | null, email: string | null) => (
    <div className="min-w-0">
      <p className="truncate font-extrabold">{name ?? '—'}</p>
      <p className="truncate text-xs text-[var(--sf-soft)]">{email ?? '—'}</p>
    </div>
  )

  const columns: DataColumn<AdminReferral>[] = [
    { key: 'referrer', label: 'Referring Parent', render: (r) => person(r.referrer_name, r.referrer_email) },
    { key: 'referred', label: 'Referred Family', render: (r) => person(r.referred_name, r.referred_email) },
    { key: 'status', label: 'Status', width: '7rem', render: (r) => <StatusBadge status={r.status} /> },
    { key: 'date', label: 'Referred On', width: '8rem', render: (r) => <span className="whitespace-nowrap">{formatDate(r.created_at)}</span> },
    { key: 'action', label: 'Action', width: '10rem', render: (r) => <div data-row-stop>{actionCell(r)}</div> },
  ]

  return (
    <div className="flex flex-col gap-5">
      {/* Stats row */}
      <StatTiles
        label="Referral totals"
        tiles={[
          { value: 'total', label: 'Total Referrals', count: stats.total, tint: 'mint' },
          { value: 'applied', label: 'Awaiting Review', count: stats.applied, tint: 'butter' },
          { value: 'enrolled', label: 'Enrolled', count: stats.enrolled, tint: 'sky' },
          { value: 'rewarded', label: 'Gift Cards Sent', count: stats.rewarded, tint: 'lav' },
        ]}
      />

      {/* Filters */}
      <FilterBar
        search={<SearchField value={search} onChange={setSearch} placeholder="Search..." label="Search referrals" />}
        activeCount={filterStatus === 'all' ? 0 : 1}
        resultCount={filtered.length}
        resultNoun="referrals"
        onClear={() => setFilterStatus('all')}
      >
        <FilterChips
          label="Status"
          options={(['all', ...STATUS_ORDER] as string[]).map((s) => ({
            value: s,
            label: s === 'all' ? 'All' : STATUS_CONFIG[s].label,
            tint: s === 'all' ? undefined : tintFor(REFERRAL_STATUS_TINT, s),
          }))}
          isActive={(s) => filterStatus === s}
          onToggle={(s) => setFilterStatus(s)}
        />
      </FilterBar>

      {filtered.length === 0 ? (
        <div className="rounded-[28px] bg-white py-16 text-center ring-1 ring-[var(--sf-ink)]/[0.06]">
          <p className="text-[15px] font-semibold text-[var(--sf-soft)]">No referrals found.</p>
        </div>
      ) : (
        <DataTable
          caption="Referrals"
          columns={columns}
          rows={filtered}
          rowKey={(r) => r.id}
          rowLabel={(r) => r.referred_name ?? r.referred_email ?? 'Referral'}
          renderCard={(r) => (
            <div className="flex flex-col gap-2">
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <p className="text-xs font-bold text-[var(--sf-soft)]">Referred Family</p>
                  {person(r.referred_name, r.referred_email)}
                </div>
                <StatusBadge status={r.status} />
              </div>
              <div className="min-w-0">
                <p className="text-xs font-bold text-[var(--sf-soft)]">Referring Parent</p>
                {person(r.referrer_name, r.referrer_email)}
              </div>
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-semibold text-[var(--sf-soft)]">{formatDate(r.created_at)}</span>
                <div data-row-stop>{actionCell(r)}</div>
              </div>
            </div>
          )}
        />
      )}
    </div>
  )
}
