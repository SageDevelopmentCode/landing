'use client'

import { useState } from 'react'
import AdminSheet from '../../_garden/AdminSheet'
import { GardenScope } from '../../_garden/GardenScope'
import { DataTable, type DataColumn } from '../../_garden/table'
import { StatTiles } from '../../_garden/filters'
import { SheetSection } from '../../_garden/sheetParts'
import { StatusPill } from '../../_garden/status'
import { EmptyState } from '@/app/parent/_garden/states'
import type { ParentFeedback } from '../../marketing/page'

function formatDate(iso: string): string {
  return new Date(iso).toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  })
}

function StarRating({ rating, size = 'sm' }: { rating: number; size?: 'sm' | 'lg' }) {
  return (
    <span
      className={`whitespace-nowrap text-[#e0a400] ${size === 'lg' ? 'text-2xl tracking-[2px]' : 'text-[13px] tracking-[1px]'}`}
      role="img"
      aria-label={`${rating} out of 5 stars`}
    >
      {'★'.repeat(rating)}{'☆'.repeat(5 - rating)}
    </span>
  )
}

function Categories({ categories }: { categories: string[] }) {
  if (categories.length === 0) return <span className="text-[var(--sf-soft)]/70">—</span>
  return (
    <span className="flex flex-wrap gap-1">
      {categories.map((cat) => (
        <StatusPill key={cat} tint="mint" size="xs">{cat}</StatusPill>
      ))}
    </span>
  )
}

const COLUMNS: DataColumn<ParentFeedback>[] = [
  { key: 'parent', label: 'Parent', width: '20%', render: (f) => <span className="font-extrabold">{f.parent_name ?? '—'}</span> },
  { key: 'email', label: 'Email', width: '24%', render: (f) => <span className="block truncate">{f.parent_email ?? '—'}</span> },
  { key: 'rating', label: 'Rating', width: '12%', render: (f) => <StarRating rating={f.rating} /> },
  { key: 'categories', label: 'Categories', render: (f) => <Categories categories={f.categories} /> },
  { key: 'date', label: 'Date', width: '12%', render: (f) => <span className="whitespace-nowrap">{formatDate(f.created_at)}</span> },
]

export function FeedbackView({ feedback: initial }: { feedback: ParentFeedback[] }) {
  const [feedback] = useState<ParentFeedback[]>(initial)
  const [selected, setSelected] = useState<ParentFeedback | null>(null)

  const avgRating = feedback.length
    ? (feedback.reduce((sum, f) => sum + f.rating, 0) / feedback.length).toFixed(1)
    : '—'
  const followUpCount = feedback.filter((f) => f.allow_follow_up).length

  function closePanel() {
    setSelected(null)
  }

  return (
    <GardenScope>
      <div className="flex flex-col gap-5">
        <StatTiles
          label="Feedback summary"
          tiles={[
            { value: 'total', label: 'Total', count: feedback.length, tint: 'sky', emoji: '💬' },
            { value: 'avg', label: 'Avg Rating', count: avgRating, tint: 'butter', emoji: '⭐' },
            { value: 'follow', label: 'Allow Follow-up', count: followUpCount, tint: 'mint', emoji: '📞' },
          ]}
        />

        {feedback.length === 0 ? (
          <EmptyState emoji="💬" title="No feedback submitted yet." />
        ) : (
          <DataTable
            caption="Parent feedback"
            columns={COLUMNS}
            rows={feedback}
            rowKey={(f) => f.id}
            rowLabel={(f) => `Open feedback from ${f.parent_name ?? 'parent'}`}
            onRowClick={setSelected}
            activeKey={selected?.id ?? null}
            renderCard={(f) => (
              <span className="flex min-w-0 flex-col gap-1.5">
                <span className="flex items-center justify-between gap-2">
                  <span className="truncate text-[15px] font-extrabold">{f.parent_name ?? '—'}</span>
                  <span className="shrink-0 text-xs font-bold text-[var(--sf-soft)]">{formatDate(f.created_at)}</span>
                </span>
                {f.parent_email && <span className="truncate text-sm font-semibold text-[var(--sf-soft)]">{f.parent_email}</span>}
                <StarRating rating={f.rating} />
                {f.categories.length > 0 && <Categories categories={f.categories} />}
              </span>
            )}
          />
        )}
      </div>

      <AdminSheet
        isOpen={!!selected}
        onClose={closePanel}
        title={selected?.parent_name ?? 'Unknown'}
        icon="💬"
        note="Feedback"
      >
        {selected && (
          <div>
            <SheetSection title="Parent">
              <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-1.5 text-sm">
                <dt className="font-bold text-[var(--sf-soft)]">Name</dt>
                <dd className="font-semibold">{selected.parent_name ?? '—'}</dd>
                <dt className="font-bold text-[var(--sf-soft)]">Email</dt>
                <dd className="break-all font-semibold">{selected.parent_email ?? '—'}</dd>
                <dt className="font-bold text-[var(--sf-soft)]">Submitted</dt>
                <dd className="font-semibold">{formatDate(selected.created_at)}</dd>
              </dl>
            </SheetSection>

            <SheetSection title="Rating">
              <span className="flex items-center gap-2">
                <StarRating rating={selected.rating} size="lg" />
                <span className="text-sm font-extrabold">{selected.rating}/5</span>
              </span>
            </SheetSection>

            <SheetSection title="Categories">
              {selected.categories.length > 0 ? (
                <Categories categories={selected.categories} />
              ) : (
                <span className="text-sm font-semibold text-[var(--sf-soft)]">None selected</span>
              )}
            </SheetSection>

            <SheetSection title="Message">
              {selected.message ? (
                <p className="whitespace-pre-wrap rounded-[18px] bg-[var(--sf-cream)] px-4 py-3 text-sm font-semibold leading-relaxed">
                  {selected.message}
                </p>
              ) : (
                <span className="text-sm font-semibold text-[var(--sf-soft)]">No message provided</span>
              )}
            </SheetSection>

            <SheetSection title="Follow-up">
              <span className="self-start">
                <StatusPill tint={selected.allow_follow_up ? 'mint' : 'butter'}>
                  {selected.allow_follow_up ? '✓ Allows follow-up' : 'No follow-up'}
                </StatusPill>
              </span>
            </SheetSection>
          </div>
        )}
      </AdminSheet>
    </GardenScope>
  )
}
