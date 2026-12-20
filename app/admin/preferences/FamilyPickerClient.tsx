'use client'

import { useMemo, useState } from 'react'
import { useRouter } from 'next/navigation'
import { ChevronRight } from 'lucide-react'
import { EmptyState } from '@/app/parent/_garden/states'
import { SearchField } from '../_garden/filters'
import { PersonAvatar } from '../_garden/avatar'
import type { EnrolledFamilyRow } from './loadFamilyPreferenceData'

export function FamilyPickerClient({ families }: { families: EnrolledFamilyRow[] }) {
  const router = useRouter()
  const [search, setSearch] = useState('')

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase()
    if (!q) return families
    return families.filter((f) => {
      const parentMatch =
        (f.full_name ?? '').toLowerCase().includes(q) ||
        (f.email ?? '').toLowerCase().includes(q)
      const childMatch = f.children.some((c) => c.name.toLowerCase().includes(q))
      return parentMatch || childMatch
    })
  }, [families, search])

  return (
    <div className="flex flex-col gap-5">
      <div className="md:max-w-sm">
        <SearchField
          value={search}
          onChange={setSearch}
          placeholder="Search parent, email, or child name..."
          label="Search families"
        />
      </div>

      {filtered.length === 0 ? (
        <EmptyState emoji="👪" title="No families match your search" />
      ) : (
        <ul className="grid grid-cols-1 gap-3 md:grid-cols-2 xl:grid-cols-3" aria-label="Enrolled families">
          {filtered.map((family) => (
            <li key={family.id} className="min-w-0">
              <button
                type="button"
                onClick={() => router.push(`/admin/preferences?parentId=${family.id}`)}
                className="group flex h-full w-full items-center gap-3.5 rounded-[22px] bg-white p-4 text-left shadow-[0_3px_0_0_rgba(43,42,38,0.06)] ring-1 ring-[var(--sf-ink)]/[0.06] transition hover:-translate-y-0.5 hover:ring-[var(--sf-ink)]/15 focus-visible:-translate-y-0.5 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-[var(--sf-sky)] active:translate-y-0.5 cursor-pointer"
              >
                <PersonAvatar id={family.id} name={family.full_name ?? family.email} size="md" />
                <span className="min-w-0 flex-1">
                  <span className="block truncate font-extrabold text-[var(--sf-ink)]">
                    {family.full_name ?? 'Unnamed parent'}
                  </span>
                  {family.email && (
                    <span className="mt-0.5 block truncate text-xs font-semibold text-[var(--sf-soft)]">
                      {family.email}
                    </span>
                  )}
                  <span className="mt-1 block text-xs font-bold text-[var(--sf-sage-deep)]">
                    {family.children.map((c) => c.name).join(' · ')}
                  </span>
                </span>
                <ChevronRight
                  className="h-4 w-4 shrink-0 text-[var(--sf-soft)] transition-transform group-hover:translate-x-0.5"
                  aria-hidden="true"
                />
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}
