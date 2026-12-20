'use client'

import { useState } from 'react'
import {
  updateTestimonialStatus,
  updateTestimonialGiftCard,
  updateTestimonialNotes,
} from '@/app/actions/updateTestimonial'
import type { Testimonial } from './page'
import AdminSheet from '../_garden/AdminSheet'
import { DataTable, type DataColumn } from '../_garden/table'
import { StatusPill, TESTIMONIAL_STATUS_TINT } from '../_garden/status'
import { SheetField, SheetFieldGrid, SheetSection } from '../_garden/sheetParts'
import { useNotify } from '../_garden/feedback'
import { SelectField, TextArea } from '@/app/parent/_garden/fields'
import { CheckIcon, btnGhostSm, btnSageSm } from '@/app/parent/_garden/ui'
import { MarketingEmpty, MarketingHeader, MarketingStats, useLatched } from './marketingParts'

const STATUS_STYLES: Record<Testimonial['status'], { label: string }> = {
  pending:  { label: 'Pending' },
  approved: { label: 'Approved' },
  featured: { label: 'Featured' },
  declined: { label: 'Declined' },
}

function StatusBadge({ status }: { status: Testimonial['status'] }) {
  return <StatusPill tint={TESTIMONIAL_STATUS_TINT[status] ?? 'sky'} size="xs">{STATUS_STYLES[status].label}</StatusPill>
}

function GiftCardBadge({ sent }: { sent: boolean }) {
  return <StatusPill tint={sent ? 'mint' : 'butter'} size="xs">{sent ? 'Sent' : 'Pending'}</StatusPill>
}

function formatDate(iso: string): string {
  return new Date(iso).toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  })
}

export function TestimonialsView({ testimonials: initial }: { testimonials: Testimonial[] }) {
  const [testimonials, setTestimonials] = useState<Testimonial[]>(initial)
  const [selected, setSelected] = useState<Testimonial | null>(null)
  const [statusSaving, setStatusSaving] = useState(false)
  const [giftCardSaving, setGiftCardSaving] = useState(false)
  const [notesDraft, setNotesDraft] = useState('')
  const [notesSaving, setNotesSaving] = useState(false)
  const [notesSaved, setNotesSaved] = useState(false)
  const notify = useNotify()
  const shown = useLatched(selected)

  function openPanel(t: Testimonial) {
    setSelected(t)
    setNotesDraft(t.admin_notes ?? '')
    setNotesSaved(false)
  }

  function closePanel() {
    setSelected(null)
  }

  function patchLocal(id: string, patch: Partial<Testimonial>) {
    setTestimonials((prev) => prev.map((t) => (t.id === id ? { ...t, ...patch } : t)))
    setSelected((prev) => (prev?.id === id ? { ...prev, ...patch } : prev))
  }

  const nameOf = (id: string) => testimonials.find((t) => t.id === id)?.parent_name ?? 'testimonial'

  async function handleStatusChange(id: string, status: string) {
    setStatusSaving(true)
    patchLocal(id, { status: status as Testimonial['status'] })
    const res = await updateTestimonialStatus(id, status).catch(() => null)
    setStatusSaving(false)
    const label = STATUS_STYLES[status as Testimonial['status']]?.label ?? status
    notify(res, {
      success: `Marked ${label} · ${nameOf(id)}`,
      error: `Couldn't update status · ${nameOf(id)}`,
      retry: () => handleStatusChange(id, status),
    })
  }

  async function handleGiftCardToggle(id: string, current: boolean) {
    setGiftCardSaving(true)
    patchLocal(id, { gift_card_sent: !current })
    const res = await updateTestimonialGiftCard(id, !current).catch(() => null)
    setGiftCardSaving(false)
    notify(res, {
      success: `${!current ? 'Gift card marked sent' : 'Gift card unmarked'} · ${nameOf(id)}`,
      error: `Couldn't update gift card · ${nameOf(id)}`,
      retry: () => handleGiftCardToggle(id, current),
    })
  }

  async function handleSaveNotes(id: string, draft = notesDraft) {
    setNotesSaving(true)
    patchLocal(id, { admin_notes: draft })
    const res = await updateTestimonialNotes(id, draft).catch(() => null)
    setNotesSaving(false)
    const ok = notify(res, {
      success: `Notes saved · ${nameOf(id)}`,
      error: `Couldn't save notes · ${nameOf(id)}`,
      retry: () => handleSaveNotes(id, draft),
    })
    if (ok) {
      setNotesSaved(true)
      setTimeout(() => setNotesSaved(false), 2500)
    }
  }

  const pendingCount = testimonials.filter((t) => t.status === 'pending').length
  const giftCardSentCount = testimonials.filter((t) => t.gift_card_sent).length

  const columns: DataColumn<Testimonial>[] = [
    {
      key: 'parent',
      label: 'Parent',
      render: (t) => (
        <div className="min-w-0">
          <p className="truncate font-extrabold">{t.parent_name}</p>
          <p className="truncate text-xs text-[var(--sf-soft)]">{t.parent_email}</p>
        </div>
      ),
    },
    { key: 'child', label: 'Child', render: (t) => t.child_name },
    {
      key: 'testimonial',
      label: 'Testimonial',
      render: (t) => <span className="block max-w-[300px] truncate text-[var(--sf-soft)]">{t.testimonial}</span>,
    },
    { key: 'status', label: 'Status', width: '7rem', render: (t) => <StatusBadge status={t.status} /> },
    { key: 'gift', label: 'Gift Card', width: '6.5rem', render: (t) => <GiftCardBadge sent={t.gift_card_sent} /> },
    { key: 'submitted', label: 'Submitted', width: '7.5rem', render: (t) => <span className="whitespace-nowrap text-[var(--sf-soft)]">{formatDate(t.created_at)}</span> },
  ]

  return (
    <div className="flex flex-col gap-6">
      {/* Header */}
      <MarketingHeader
        title="Testimonials"
        subtitle="Parent experience submissions — review, approve, and send gift cards"
      />

      {/* Stats */}
      <MarketingStats
        label="Testimonial totals"
        stats={[
          { label: 'Total', value: testimonials.length },
          { label: 'Pending Review', value: pendingCount, tint: 'butter' },
          { label: 'Gift Cards Sent', value: giftCardSentCount, tint: 'lav' },
        ]}
      />

      {/* Empty state */}
      {testimonials.length === 0 && <MarketingEmpty>No testimonials submitted yet.</MarketingEmpty>}

      {/* Table */}
      {testimonials.length > 0 && (
        <DataTable
          caption="Testimonials"
          columns={columns}
          rows={testimonials}
          rowKey={(t) => t.id}
          rowLabel={(t) => `Open testimonial · ${t.parent_name}`}
          onRowClick={openPanel}
          activeKey={selected?.id ?? null}
          cardsBelow="lg"
          renderCard={(t) => (
            <div className="flex flex-col gap-1.5">
              <div className="flex items-start justify-between gap-2">
                <p className="min-w-0 truncate text-[15px] font-extrabold">{t.parent_name}</p>
                <StatusBadge status={t.status} />
              </div>
              <p className="truncate text-sm text-[var(--sf-soft)]">{t.child_name} · {formatDate(t.created_at)}</p>
              <p className="line-clamp-2 text-sm">{t.testimonial}</p>
              <div className="flex items-center gap-1.5 text-xs font-bold text-[var(--sf-soft)]">
                Gift card <GiftCardBadge sent={t.gift_card_sent} />
              </div>
            </div>
          )}
        />
      )}

      {/* Detail sheet */}
      <AdminSheet
        isOpen={!!selected}
        onClose={closePanel}
        title={shown?.parent_name ?? ''}
        icon="💬"
        note="Testimonial"
      >
        {shown && (
          <>
            {/* Parent info */}
            <SheetSection title="Parent" action={<StatusBadge status={shown.status} />}>
              <SheetFieldGrid>
                <SheetField label="Name" value={shown.parent_name} />
                <SheetField label="Email" value={shown.parent_email} />
                <SheetField label="Child" value={shown.child_name} />
                <SheetField label="Submitted" value={formatDate(shown.created_at)} />
              </SheetFieldGrid>
            </SheetSection>

            {/* Testimonial text */}
            <SheetSection title="Testimonial">
              <blockquote className="whitespace-pre-wrap rounded-[18px] bg-[var(--sf-cream)] px-4 py-3.5 text-[15px] leading-relaxed">
                {shown.testimonial}
              </blockquote>
            </SheetSection>

            <SheetSection title="Review">
              {/* Status */}
              <SelectField
                label="Status"
                value={shown.status}
                disabled={statusSaving}
                onChange={(v) => handleStatusChange(shown.id, v)}
                options={[
                  { value: 'pending', label: 'Pending' },
                  { value: 'approved', label: 'Approved' },
                  { value: 'featured', label: 'Featured' },
                  { value: 'declined', label: 'Declined' },
                ]}
              />

              {/* Gift card */}
              <div>
                <p className="mb-1.5 text-sm font-extrabold">Gift Card</p>
                <button
                  type="button"
                  onClick={() => handleGiftCardToggle(shown.id, shown.gift_card_sent)}
                  disabled={giftCardSaving}
                  aria-pressed={shown.gift_card_sent}
                  className={`${btnGhostSm} ${shown.gift_card_sent ? '!bg-[var(--sf-mint)] !text-[var(--sf-sage-deep)]' : ''}`}
                >
                  {shown.gift_card_sent ? '✓ Gift card sent' : 'Mark gift card sent'}
                </button>
              </div>
            </SheetSection>

            {/* Admin notes */}
            <SheetSection title="Admin Notes">
              <TextArea
                label={<span className="sr-only">Admin Notes</span>}
                value={notesDraft}
                onChange={setNotesDraft}
                rows={3}
                placeholder="Internal notes…"
              />
              <div>
                <button
                  type="button"
                  onClick={() => handleSaveNotes(shown.id)}
                  disabled={notesSaving}
                  className={`${btnSageSm} ${notesSaved ? '!bg-[var(--sf-mint)] !text-[var(--sf-sage-deep)]' : ''}`}
                >
                  {notesSaved ? <CheckIcon className="h-4 w-4" /> : null}
                  {notesSaving ? 'Saving…' : notesSaved ? '✓ Saved' : 'Save notes'}
                </button>
              </div>
            </SheetSection>
          </>
        )}
      </AdminSheet>
    </div>
  )
}
