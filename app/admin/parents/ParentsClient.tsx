'use client'

import { useState } from 'react'
import { ParentDetailSidebar } from '../components/ParentDetailSidebar'
import { DataTable, type DataColumn } from '../_garden/table'
import { FilterBar, SearchField } from '../_garden/filters'
import { PersonAvatar } from '../_garden/avatar'
import { EmptyState } from '@/app/parent/_garden/states'
import { useToast } from '@/app/_garden/toast'

type Parent = {
  id: string
  email: string | null
  full_name: string | null
  profile_image_url?: string | null
  g1_cell_phone: string | null
  g1_work_phone: string | null
  g1_preferred_contact: boolean | null
  g1_lives_with_child: boolean | null
  g1_has_custody: boolean | null
  g2_full_name: string | null
  g2_relationship: string | null
  g2_email: string | null
  g2_cell_phone: string | null
  g2_work_phone: string | null
  [key: string]: unknown
}

type ParentDetail = {
  children: {
    id: string
    child_legal_name: string | null
    dob_month: string | null
    dob_day: string | null
    dob_year: string | null
  }[]
  applications: {
    id: string
    child_legal_name: string | null
    program: string | null
    drop_in_program: string | null
    status: string
    approved: boolean
    approved_at: string | null
    updated_at: string | null
  }[]
}

interface ParentsClientProps {
  parents: Parent[]
  fetchParentDetail: (parentId: string) => Promise<ParentDetail>
}

const dash = <span className="text-[var(--sf-soft)]/70">—</span>

const COLUMNS: DataColumn<Parent>[] = [
  {
    key: 'name',
    label: 'Full Name',
    width: '24%',
    render: (p) => (
      <span className="flex min-w-0 items-center gap-2.5">
        <PersonAvatar id={p.id} name={p.full_name} src={p.profile_image_url} />
        <span className="truncate font-extrabold">{p.full_name ?? '—'}</span>
      </span>
    ),
  },
  { key: 'g1_cell', label: 'G1 Cell Phone', render: (p) => p.g1_cell_phone ?? dash },
  { key: 'g2_name', label: 'G2 Full Name', render: (p) => p.g2_full_name ?? dash },
  { key: 'g2_rel', label: 'G2 Relationship', render: (p) => p.g2_relationship ?? dash },
  { key: 'g2_email', label: 'G2 Email', render: (p) => <span className="block truncate">{p.g2_email ?? dash}</span> },
  { key: 'g2_cell', label: 'G2 Cell Phone', render: (p) => p.g2_cell_phone ?? dash },
]

function ParentCard({ parent }: { parent: Parent }) {
  const g2 = [parent.g2_full_name, parent.g2_relationship].filter(Boolean).join(' · ')
  return (
    <span className="flex min-w-0 items-center gap-3">
      <PersonAvatar id={parent.id} name={parent.full_name} src={parent.profile_image_url} size="md" />
      <span className="min-w-0 flex-1">
        <span className="block truncate text-[15px] font-extrabold">{parent.full_name ?? '—'}</span>
        {parent.g1_cell_phone && (
          <span className="block truncate text-sm font-semibold text-[var(--sf-soft)]">{parent.g1_cell_phone}</span>
        )}
        {g2 && <span className="block truncate text-xs font-bold text-[var(--sf-soft)]/80">G2: {g2}</span>}
      </span>
    </span>
  )
}

export function ParentsClient({ parents: initialParents, fetchParentDetail }: ParentsClientProps) {
  const [parents, setParents] = useState<Parent[]>(initialParents)
  const [searchQuery, setSearchQuery] = useState('')
  const [selectedParent, setSelectedParent] = useState<Parent | null>(null)
  const [detail, setDetail] = useState<ParentDetail | null>(null)
  const [loading, setLoading] = useState(false)

  const toast = useToast()

  const handleRowClick = async (parent: Parent) => {
    setSelectedParent(parent)
    setDetail(null)
    setLoading(true)
    try {
      const result = await fetchParentDetail(parent.id)
      setDetail(result)
    } catch {
      toast.show({
        tone: 'error',
        title: `Couldn't load ${parent.full_name ?? 'this parent'}`,
        message: 'Please check your connection and try again.',
        action: { label: 'Try again', onClick: () => void handleRowClick(parent) },
      })
    } finally {
      setLoading(false)
    }
  }

  const handleClose = () => {
    setSelectedParent(null)
    setDetail(null)
  }

  const handleParentDeleted = (parentId: string) => {
    setParents((prev) => prev.filter((p) => p.id !== parentId))
  }

  const filteredParents = searchQuery
    ? parents.filter((p) => {
        const q = searchQuery.toLowerCase()
        return (
          p.full_name?.toLowerCase().includes(q) ||
          p.email?.toLowerCase().includes(q) ||
          p.g1_cell_phone?.toLowerCase().includes(q) ||
          p.g2_full_name?.toLowerCase().includes(q) ||
          p.g2_email?.toLowerCase().includes(q) ||
          p.g2_cell_phone?.toLowerCase().includes(q)
        )
      })
    : parents

  return (
    <>
      <FilterBar
        search={
          <SearchField value={searchQuery} onChange={setSearchQuery} placeholder="Search..." label="Search parents" />
        }
        activeCount={0}
        resultCount={filteredParents.length}
        resultNoun={filteredParents.length === 1 ? 'parent' : 'parents'}
      />

      {filteredParents.length === 0 ? (
        <EmptyState emoji="👪" title="No parents found." />
      ) : (
        <DataTable
          caption="Parents"
          columns={COLUMNS}
          rows={filteredParents}
          rowKey={(p) => p.id}
          rowLabel={(p) => `Open ${p.full_name ?? 'parent'}`}
          onRowClick={handleRowClick}
          activeKey={selectedParent?.id ?? null}
          renderCard={(p) => <ParentCard parent={p} />}
        />
      )}

      <ParentDetailSidebar
        parent={selectedParent}
        detail={detail}
        loading={loading}
        onClose={handleClose}
        onParentDeleted={handleParentDeleted}
      />
    </>
  )
}
