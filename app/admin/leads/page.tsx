'use client'

import { useState, useEffect } from 'react'
import { createBrowserClient } from '@supabase/ssr'
import { Download, Plus } from 'lucide-react'

import { InlineStatusEditor } from '../components/InlineStatusEditor'
import { TagEditor } from '../components/TagEditor'
import { LeadsDetailSidebar } from '../components/LeadsDetailSidebar'
import { AddLeadSidebar } from '../components/AddLeadSidebar'
import { LeadStatus, allLeadStatuses, leadStatusLabels } from '../../types/lead-status'
import { AdminPage, AdminPageHeader } from '../_garden/AdminPage'
import { DataTable, ColumnsMenu, type DataColumn } from '../_garden/table'
import { FilterBar, FilterChips, SearchField } from '../_garden/filters'
import { LEAD_STATUS_TINT, StatusPill, TagChip, tagTint } from '../_garden/status'
import { EmptyState, SkeletonList } from '@/app/parent/_garden/states'
import { btnGhostSm, btnInkSm } from '@/app/parent/_garden/ui'

const COLUMNS = [
  { key: 'type',       label: 'Type' },
  { key: 'name',       label: 'Name/Parent' },
  { key: 'contact',    label: 'Contact' },
  { key: 'child',      label: 'Child Info' },
  { key: 'message',    label: 'Message' },
  { key: 'start_date', label: 'Start Date' },
  { key: 'status',     label: 'Status' },
  { key: 'tags',       label: 'Tags' },
  { key: 'submitted',  label: 'Submitted' },
]

type WaitlistLead = {
  id: string
  type: 'waitlist'
  parent_name: string
  email: string
  phone: string
  child_name: string
  child_age: number | null
  status: LeadStatus
  created_at: string
  notes?: string | null
  preferred_start_date?: string | null
  special_interests?: string | null
  call_notes?: string | null
  tags?: string[]
}

type ContactLead = {
  id: string
  type: 'contact'
  name: string
  email: string
  phone: string
  message: string
  status: LeadStatus
  created_at: string
  call_notes?: string | null
  tags?: string[]
}

type Lead = WaitlistLead | ContactLead

export default function LeadsPage() {
  const [leads, setLeads] = useState<Lead[]>([])
  const [selectedLead, setSelectedLead] = useState<Lead | null>(null)
  const [isLoading, setIsLoading] = useState(true)
  const [isAddLeadOpen, setIsAddLeadOpen] = useState(false)
  const [statusFilter, setStatusFilter] = useState<LeadStatus | 'all'>('all')
  const [tagFilters, setTagFilters] = useState<Set<string>>(new Set())
  const [hiddenColumns, setHiddenColumns] = useState<Set<string>>(new Set(['start_date']))
  const [searchQuery, setSearchQuery] = useState('')

  useEffect(() => {
    const supabase = createBrowserClient(
      process.env.NEXT_PUBLIC_SUPABASE_URL!,
      process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!
    )

    async function fetchLeads() {
      // Fetch waitlist submissions
      const { data: waitlistData } = await supabase
        .schema('waitlist')
        .from('submissions')
        .select('*')
        .eq('is_deleted', false)
        .order('created_at', { ascending: false })

      // Fetch contact submissions
      const { data: contactData } = await supabase
        .schema('contact')
        .from('submissions')
        .select('*')
        .eq('is_deleted', false)
        .order('created_at', { ascending: false })

      // Combine and add type field
      const waitlistLeads: WaitlistLead[] = (waitlistData || []).map((item) => ({
        ...item,
        type: 'waitlist' as const,
      }))

      const contactLeads: ContactLead[] = (contactData || []).map((item) => ({
        ...item,
        type: 'contact' as const,
      }))

      // Merge and sort by created_at
      const allLeads = [...waitlistLeads, ...contactLeads].sort(
        (a, b) =>
          new Date(b.created_at).getTime() - new Date(a.created_at).getTime()
      )

      setLeads(allLeads)
      setIsLoading(false)
    }

    fetchLeads()
  }, [])

  const handleLeadUpdate = (leadId: string, newStatus: LeadStatus) => {
    setLeads((prevLeads) =>
      prevLeads.map((lead) =>
        lead.id === leadId ? { ...lead, status: newStatus } : lead
      )
    )
  }

  const handleTagsUpdate = (leadId: string, newTags: string[]) => {
    setLeads((prevLeads) =>
      prevLeads.map((lead) =>
        lead.id === leadId ? { ...lead, tags: newTags } : lead
      )
    )
  }

  const handleLeadFieldsUpdate = (updatedLead: Lead) => {
    setLeads((prev) => prev.map((l) => (l.id === updatedLead.id ? updatedLead : l)))
    setSelectedLead(updatedLead)
  }

  const handleLeadDeleted = (leadId: string) => {
    setLeads((prevLeads) => prevLeads.filter((lead) => lead.id !== leadId))
    setSelectedLead(null)
  }

  const handleLeadAdded = (newLead: WaitlistLead) => {
    setLeads((prevLeads) => [newLead, ...prevLeads])
    setIsAddLeadOpen(false)
  }

  const filteredLeads = leads
    .filter((l) => statusFilter === 'all' || l.status === statusFilter)
    .filter((l) => tagFilters.size === 0 || [...tagFilters].every((t) => (l.tags ?? []).includes(t)))
    .filter((l) => {
      if (!searchQuery) return true
      const q = searchQuery.toLowerCase()
      const name = l.type === 'waitlist' ? l.parent_name : l.name
      const msg = l.type === 'contact' ? l.message : (l as WaitlistLead).special_interests ?? ''
      const childName = l.type === 'waitlist' ? (l as WaitlistLead).child_name : ''
      return (
        name?.toLowerCase().includes(q) ||
        l.email?.toLowerCase().includes(q) ||
        l.phone?.toLowerCase().includes(q) ||
        childName?.toLowerCase().includes(q) ||
        msg?.toLowerCase().includes(q)
      )
    })

  const statusCounts = leads.reduce((acc, lead) => {
    acc[lead.status] = (acc[lead.status] || 0) + 1
    return acc
  }, {} as Record<LeadStatus, number>)

  const tagCounts = leads.reduce((acc, lead) => {
    ;(lead.tags ?? []).forEach((tag) => {
      acc[tag] = (acc[tag] || 0) + 1
    })
    return acc
  }, {} as Record<string, number>)

  const toggleTag = (tag: string) => {
    setTagFilters((prev) => {
      const next = new Set(prev)
      if (next.has(tag)) next.delete(tag)
      else next.add(tag)
      return next
    })
  }


  const leadName = (l: Lead) => (l.type === 'waitlist' ? l.parent_name : l.name) || 'Unnamed lead'

  const toggleColumn = (key: string) => {
    setHiddenColumns((prev) => {
      const next = new Set(prev)
      if (next.has(key)) next.delete(key)
      else next.add(key)
      return next
    })
  }

  const columns: DataColumn<Lead>[] = [
    {
      key: 'type',
      label: 'Type',
      width: '7rem',
      render: (lead) => <TypePill type={lead.type} />,
    },
    {
      key: 'name',
      label: 'Name/Parent',
      render: (lead) => <span className="block truncate font-extrabold">{leadName(lead)}</span>,
    },
    {
      key: 'contact',
      label: 'Contact',
      render: (lead) => (
        <div className="min-w-0">
          <div className="truncate text-xs font-semibold text-[var(--sf-ink)]">{lead.email}</div>
          <div className="truncate text-xs font-semibold text-[var(--sf-soft)]">{lead.phone}</div>
        </div>
      ),
    },
    {
      key: 'child',
      label: 'Child Info',
      render: (lead) =>
        lead.type === 'waitlist' ? (
          <div className="min-w-0">
            <div className="truncate text-xs font-semibold">{lead.child_name}</div>
            <div className="text-xs font-semibold text-[var(--sf-soft)]">Age: {lead.child_age || 'N/A'}</div>
          </div>
        ) : (
          <Dash />
        ),
    },
    {
      key: 'message',
      label: 'Message',
      render: (lead) => {
        const text = lead.type === 'contact' ? lead.message : lead.special_interests
        return text ? (
          <span className="block truncate text-xs font-semibold text-[var(--sf-soft)]" title={text}>
            {text}
          </span>
        ) : (
          <Dash />
        )
      },
    },
    {
      key: 'start_date',
      label: 'Start Date',
      render: (lead) => (
        <span className="text-xs font-semibold text-[var(--sf-soft)]">
          {lead.type === 'waitlist' && lead.preferred_start_date ? lead.preferred_start_date : '—'}
        </span>
      ),
    },
    {
      key: 'status',
      label: 'Status',
      width: '11rem',
      render: (lead) => (
        <InlineStatusEditor
          status={lead.status}
          leadId={lead.id}
          leadType={lead.type}
          onStatusChange={handleLeadUpdate}
          leadName={leadName(lead)}
        />
      ),
    },
    {
      key: 'tags',
      label: 'Tags',
      render: (lead) => (
        <TagEditor
          tags={lead.tags ?? []}
          leadId={lead.id}
          leadType={lead.type}
          onTagsChange={handleTagsUpdate}
          leadName={leadName(lead)}
        />
      ),
    },
    {
      key: 'submitted',
      label: 'Submitted',
      width: '7.5rem',
      render: (lead) => (
        <span className="text-xs font-semibold tabular-nums text-[var(--sf-soft)]">
          {new Date(lead.created_at).toLocaleDateString()}
        </span>
      ),
    },
  ]

  const activeFilterCount = (statusFilter === 'all' ? 0 : 1) + tagFilters.size
  const tagNames = Object.keys(tagCounts)

  return (
    <AdminPage width="wide">
      <AdminPageHeader
        title="Leads"
        subtitle={
          isLoading
            ? 'Loading...'
            : statusFilter === 'all'
              ? `${leads.length} total submissions`
              : `${filteredLeads.length} of ${leads.length} submissions`
        }
        actions={
          <>
            <ColumnsMenu columns={COLUMNS} hidden={hiddenColumns} onToggle={toggleColumn} />
            <button type="button" onClick={() => setIsAddLeadOpen(true)} className={btnInkSm}>
              <Plus className="h-4 w-4" aria-hidden="true" />
              Add Lead
            </button>
            <a href="/api/admin/export-leads" className={btnGhostSm} title="Export to CSV" aria-label="Export to CSV">
              <Download className="h-4 w-4" aria-hidden="true" />
              <span className="hidden md:inline">Export to CSV</span>
            </a>
          </>
        }
      />

      {isLoading ? (
        <SkeletonList rows={6} rowClassName="h-14" label="Loading..." />
      ) : (
        <>
          <FilterBar
            activeCount={activeFilterCount}
            resultCount={filteredLeads.length}
            resultNoun={filteredLeads.length === 1 ? 'lead' : 'leads'}
            onClear={() => {
              setStatusFilter('all')
              setTagFilters(new Set())
            }}
            search={<SearchField value={searchQuery} onChange={setSearchQuery} placeholder="Search..." label="Search leads" />}
          >
            <FilterChips<LeadStatus | 'all'>
              label="Status"
              options={[
                { value: 'all', label: 'All', count: leads.length },
                ...allLeadStatuses
                  .filter((s) => (statusCounts[s] || 0) > 0)
                  .map((s) => ({ value: s, label: leadStatusLabels[s], count: statusCounts[s], tint: LEAD_STATUS_TINT[s] })),
              ]}
              isActive={(v) => statusFilter === v}
              onToggle={(v) => setStatusFilter(v === 'all' || statusFilter === v ? 'all' : v)}
            />
            {tagNames.length > 0 ? (
              <FilterChips
                label="Filter by tag"
                options={tagNames.map((tag) => ({ value: tag, label: tag, count: tagCounts[tag], tint: tagTint(tag) }))}
                isActive={(t) => tagFilters.has(t)}
                onToggle={toggleTag}
              />
            ) : null}
          </FilterBar>

          {leads.length === 0 ? (
            <EmptyState emoji="🌱" title="No submissions yet" />
          ) : filteredLeads.length === 0 ? (
            <EmptyState emoji="🔎" tint="butter" title="No leads match this filter" />
          ) : (
            <DataTable
              caption="Leads"
              columns={columns}
              rows={filteredLeads}
              rowKey={(l) => l.id}
              rowLabel={(l) => `Open ${leadName(l)}`}
              onRowClick={setSelectedLead}
              hiddenColumns={hiddenColumns}
              activeKey={selectedLead?.id ?? null}
              renderCard={(lead) => <LeadCard lead={lead} name={leadName(lead)} />}
            />
          )}
        </>
      )}

      <LeadsDetailSidebar
        key={selectedLead?.id ?? 'none'}
        submission={selectedLead}
        onClose={() => setSelectedLead(null)}
        onLeadUpdate={handleLeadUpdate}
        onLeadFieldsUpdate={handleLeadFieldsUpdate}
        onLeadDeleted={handleLeadDeleted}
        onTagsUpdate={handleTagsUpdate}
      />

      <AddLeadSidebar
        isOpen={isAddLeadOpen}
        onClose={() => setIsAddLeadOpen(false)}
        onLeadAdded={handleLeadAdded}
      />
    </AdminPage>
  )
}

function Dash() {
  return (
    <span className="text-[var(--sf-soft)]/60">
      <span aria-hidden="true">—</span>
      <span className="sr-only">None</span>
    </span>
  )
}

function TypePill({ type }: { type: Lead['type'] }) {
  return (
    <StatusPill tint={type === 'waitlist' ? 'butter' : 'sky'} size="xs">
      {type === 'waitlist' ? 'Waitlist' : 'Contact'}
    </StatusPill>
  )
}

/** Phone card for one lead (read-only; tap opens the sheet). */
function LeadCard({ lead, name }: { lead: Lead; name: string }) {
  const tags = lead.tags ?? []
  return (
    <>
      <div className="mb-2 flex items-center justify-between gap-2">
        <div className="flex min-w-0 flex-wrap items-center gap-1.5">
          <TypePill type={lead.type} />
          <StatusPill tint={LEAD_STATUS_TINT[lead.status]} size="xs" dot>
            {leadStatusLabels[lead.status]}
          </StatusPill>
        </div>
        <span className="shrink-0 text-xs font-bold tabular-nums text-[var(--sf-soft)]">
          {new Date(lead.created_at).toLocaleDateString()}
        </span>
      </div>
      <p className="truncate text-base font-extrabold">{name}</p>
      <p className="truncate text-sm font-semibold text-[var(--sf-soft)]">{lead.email}</p>
      {lead.phone ? <p className="text-sm font-semibold text-[var(--sf-soft)]">{lead.phone}</p> : null}
      {lead.type === 'waitlist' && lead.child_name ? (
        <p className="mt-1.5 text-xs font-bold text-[var(--sf-sage-deep)]">
          Child: {lead.child_name}
          {lead.child_age ? `, age ${lead.child_age}` : ''}
        </p>
      ) : null}
      {lead.type === 'contact' && lead.message ? (
        <p className="mt-1.5 line-clamp-2 text-xs font-semibold text-[var(--sf-soft)]">{lead.message}</p>
      ) : null}
      {tags.length > 0 ? (
        <div className="mt-2 flex flex-wrap gap-1">
          {tags.map((tag) => (
            <TagChip key={tag} tag={tag} size="xs" />
          ))}
        </div>
      ) : null}
    </>
  )
}
