'use client'

/**
 * Shared Garden pieces for the Programs pages (ProgramClient, AttendanceProgramClient,
 * SummerProgramClient): the programs nav, the page frame, the tag-exclusion chips,
 * teacher tabs and student tiles.
 */

import Link from 'next/link'
import { usePathname } from 'next/navigation'
import type { ReactNode } from 'react'
import { AdminPage, AdminPageHeader } from '../_garden/AdminPage'
import { FilterChips } from '../_garden/filters'
import { PersonAvatar, initialsOf } from '../_garden/avatar'
import { PRESET_TAGS } from '../constants/applicationTags'

export const PROGRAMS_SUB_NAV = [
  { label: 'Summer 2026', href: '/admin/programs/summer_26' },
  { label: 'School Year 2026–2027', href: '/admin/programs/school_year_26_27' },
  { label: 'Homeschool Drop-In', href: '/admin/programs/homeschool_drop_in' },
  { label: 'Aftercare', href: '/admin/programs/aftercare' },
  { label: 'Field Fun Fridays', href: '/admin/programs/field_friday' },
]

export const PROGRAM_LABELS: Record<string, string> = {
  summer_26: 'Summer 2026',
  school_year_26_27: 'School Year 2026–2027',
  homeschool_drop_in: 'Homeschool Drop-In',
  aftercare: 'Aftercare Extended Learning',
  field_friday: 'Field Fun Fridays',
}

/** Programs sub-nav: a pill row of links that scrolls sideways on phones. */
export function ProgramsNav() {
  const pathname = usePathname()
  return (
    <nav aria-label="Programs" className="-mx-4 overflow-x-auto px-4 pb-1 [scrollbar-width:none] sm:mx-0 sm:px-0 [&::-webkit-scrollbar]:hidden">
      <ul className="flex w-max gap-2">
        {PROGRAMS_SUB_NAV.map((item) => {
          const active = pathname === item.href
          return (
            <li key={item.href}>
              <Link
                href={item.href}
                aria-current={active ? 'page' : undefined}
                className={`inline-flex min-h-11 items-center whitespace-nowrap rounded-full px-4 text-sm font-extrabold transition focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-[var(--sf-sky)] ${
                  active
                    ? 'bg-[var(--sf-mint)] text-[var(--sf-sage-deep)]'
                    : 'bg-white text-[var(--sf-soft)] shadow-[0_3px_0_0_rgba(43,42,38,0.06)] ring-1 ring-[var(--sf-ink)]/[0.08] hover:text-[var(--sf-ink)]'
                }`}
              >
                {item.label}
              </Link>
            </li>
          )
        })}
      </ul>
    </nav>
  )
}

/** Page frame shared by every program page: nav, then the header, then the content. */
export function ProgramsShell({
  title,
  subtitle,
  children,
}: {
  title: ReactNode
  subtitle?: ReactNode
  children: ReactNode
}) {
  return (
    <AdminPage width="wide">
      <div className="flex flex-col gap-6">
        <ProgramsNav />
        <AdminPageHeader title={title} subtitle={subtitle} />
        <div className="flex min-w-0 flex-col gap-5">{children}</div>
      </div>
    </AdminPage>
  )
}

/** "Exclude:" tag chips (coral when on). */
export function ExcludeTagsFilter({
  excluded,
  onToggle,
  onClear,
}: {
  excluded: Set<string>
  onToggle: (tag: string) => void
  onClear: () => void
}) {
  return (
    <FilterChips
      label="Exclude:"
      variant="exclude"
      options={PRESET_TAGS.map((tag) => ({ value: tag, label: tag }))}
      isActive={(tag) => excluded.has(tag)}
      onToggle={onToggle}
      onClear={onClear}
      clearLabel="Clear all"
    />
  )
}

export type TeacherTabOption = {
  id: string
  name: string | null
  /** Small pill after the name (classroom, count). */
  badge?: ReactNode
  /** Text in the avatar circle; defaults to the name's initials. */
  mark?: string
}

/** Teacher picker: one pill per teacher, the active one ink. */
export function TeacherTabs({
  options,
  value,
  onChange,
}: {
  options: TeacherTabOption[]
  value: string | null
  onChange: (id: string) => void
}) {
  return (
    <div role="group" aria-label="Teachers" className="flex flex-wrap gap-2">
      {options.map((o) => {
        const active = o.id === value
        return (
          <button
            key={o.id}
            type="button"
            aria-pressed={active}
            onClick={() => onChange(o.id)}
            className={`inline-flex min-h-11 max-w-full cursor-pointer items-center gap-2 rounded-full py-1.5 pl-1.5 pr-3.5 text-sm font-extrabold transition focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-[var(--sf-sky)] ${
              active
                ? 'bg-[var(--sf-ink)] text-white shadow-[0_3px_0_0_rgba(0,0,0,0.25)]'
                : 'bg-white text-[var(--sf-soft)] shadow-[0_3px_0_0_rgba(43,42,38,0.06)] ring-1 ring-[var(--sf-ink)]/[0.08] hover:text-[var(--sf-ink)]'
            }`}
          >
            <span
              aria-hidden="true"
              className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-xs font-extrabold ${
                active ? 'bg-white/20 text-white' : 'bg-[var(--sf-mint)] text-[var(--sf-sage-deep)]'
              }`}
            >
              {o.mark ?? initialsOf(o.name)}
            </span>
            <span className="truncate">{o.name ?? '—'}</span>
            {o.badge != null ? (
              <span
                className={`shrink-0 rounded-full px-2 py-0.5 text-xs font-bold ${
                  active ? 'bg-white/20 text-white' : 'bg-[var(--sf-mint)] text-[var(--sf-sage-deep)]'
                }`}
              >
                {o.badge}
              </span>
            ) : null}
          </button>
        )
      })}
    </div>
  )
}

/** Responsive grid for student tiles. */
export function StudentGrid({ children, label }: { children: ReactNode; label?: string }) {
  return (
    <ul aria-label={label} className="grid grid-cols-1 gap-3 sm:grid-cols-[repeat(auto-fill,minmax(220px,1fr))]">
      {children}
    </ul>
  )
}

/** A student as a tappable tile: avatar, name, grade and tags. Opens the student sheet. */
export function StudentTile({
  id,
  name,
  grade,
  imageUrl,
  tags,
  onClick,
}: {
  id: string
  name: string | null
  grade: string | null
  imageUrl: string | null
  tags: string[]
  onClick: () => void
}) {
  return (
    <li className="min-w-0">
      <button
        type="button"
        onClick={onClick}
        className="flex h-full w-full min-w-0 cursor-pointer items-center gap-3 rounded-[20px] bg-white p-3 text-left shadow-[0_3px_0_0_rgba(43,42,38,0.06)] ring-1 ring-[var(--sf-ink)]/[0.06] transition hover:bg-[var(--sf-cream)] focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-[var(--sf-sky)] active:translate-y-0.5"
      >
        <PersonAvatar id={id} name={name ?? '?'} src={imageUrl} size="md" />
        <span className="min-w-0 flex-1">
          <span className="block truncate text-[15px] font-extrabold">{name ?? '—'}</span>
          {grade ? <span className="block truncate text-xs font-semibold text-[var(--sf-soft)]">{grade}</span> : null}
          {tags.length > 0 ? (
            <span className="mt-1 flex flex-wrap gap-1">
              {tags.map((tag) => (
                <span key={tag} className="rounded-full bg-[var(--sf-mint)] px-2 py-0.5 text-[11px] font-bold text-[var(--sf-sage-deep)]">
                  {tag}
                </span>
              ))}
            </span>
          ) : null}
        </span>
      </button>
    </li>
  )
}

/** Centered muted message (empty lists). */
export function ProgramEmpty({ children }: { children: ReactNode }) {
  return (
    <div className="flex items-center justify-center rounded-[24px] bg-white/60 px-5 py-16 text-center text-[15px] font-semibold text-[var(--sf-soft)] ring-1 ring-[var(--sf-ink)]/[0.06]">
      <p>{children}</p>
    </div>
  )
}
