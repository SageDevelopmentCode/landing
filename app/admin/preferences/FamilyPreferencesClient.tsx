'use client'

import { useId, useMemo, useState } from 'react'
import Link from 'next/link'
import { ArrowLeft } from 'lucide-react'
import type { Activity } from '@/app/actions/activities'
import type { PreferenceEntry } from '@/app/actions/preferences'
import {
  adminSaveActivityPreferences,
  adminSaveSchoolDayFoodPreferences,
  adminSetStudentDefaultPreference,
} from '@/app/actions/adminPreferences'
import type {
  EmergencySnackPreference,
  SharedFoodPreference,
} from '@/app/actions/schoolDayFoodPreferences'
import {
  EMERGENCY_SNACK_OPTIONS,
  SHARED_FOOD_OPTIONS,
} from '@/app/parent/preferences/SchoolDayFoodPreferencesSheet'
import { AdminPageHeader } from '../_garden/AdminPage'
import { Panel, PanelEmpty } from '../_garden/kit'
import { PersonAvatar } from '../_garden/avatar'
import { PARTICIPATION_LEVEL_TINT, StatusPill, tintFor } from '../_garden/status'
import { useNotify } from '../_garden/feedback'
import { PillTabs } from '@/app/parent/_garden/tabs'
import { EmptyState } from '@/app/parent/_garden/states'
import { SelectField, inputCls } from '@/app/parent/_garden/fields'
import { Spinner, btnSageSm, linkSoft } from '@/app/parent/_garden/ui'
import type {
  FamilyPreferenceData,
  PreferenceChild,
  SchoolDayFoodPreference,
  StudentDefaultPreference,
} from './loadFamilyPreferenceData'

type ParticipationLevel = 'watch' | 'cook_no_eat' | 'full'

type ActivityPreference = {
  level: ParticipationLevel | null
  notes: string
}

type AllPreferences = Record<string, Record<string, ActivityPreference>>

const LEVEL_LABELS: Record<ParticipationLevel, string> = {
  watch: 'Watch only',
  cook_no_eat: "Cook, don't eat",
  full: 'Full participation',
}

function LevelPill({ level, children }: { level: ParticipationLevel; children?: React.ReactNode }) {
  return (
    <StatusPill tint={tintFor(PARTICIPATION_LEVEL_TINT, level)} size="xs" className="shrink-0">
      {children ?? LEVEL_LABELS[level]}
    </StatusPill>
  )
}

const LEVELS: { value: ParticipationLevel; label: string }[] = [
  { value: 'watch', label: 'Watch only' },
  { value: 'cook_no_eat', label: "Cook, don't eat" },
  { value: 'full', label: 'Full participation' },
]

function buildInitialPreferences(
  children: PreferenceChild[],
  activities: Activity[],
  savedPreferences: FamilyPreferenceData['savedPreferences'],
  studentDefaults: StudentDefaultPreference[],
): AllPreferences {
  const init: AllPreferences = {}
  for (const child of children) {
    init[child.id] = {}
    const defaultLevel =
      studentDefaults.find((d) => d.student_id === child.id)?.participation_level ?? null
    for (const activity of activities) {
      const saved = savedPreferences.find(
        (s) => s.student_id === child.id && s.activity_id === activity.id,
      )
      init[child.id][activity.id] = saved
        ? { level: saved.participation_level, notes: saved.notes }
        : { level: defaultLevel, notes: '' }
    }
  }
  return init
}

function getVisibleActivities(
  activities: Activity[],
  studentId: string,
  paidDatesByStudent: Record<string, string[]>,
): Activity[] {
  const today = new Date().toISOString().slice(0, 10)
  const paidDates = paidDatesByStudent[studentId] ?? []
  return activities.filter(
    (a) =>
      (!a.activity_date || paidDates.includes(a.activity_date)) &&
      (!a.activity_date || a.activity_date >= today),
  )
}

type SchoolDayFoodAdminSectionProps = {
  studentId: string
  childName: string
  effectiveParentId: string
  initialEmergencySnack: EmergencySnackPreference | ''
  initialSharedFood: SharedFoodPreference | ''
  onSaved: (saved: SchoolDayFoodPreference) => void
}

function SchoolDayFoodAdminSection({
  studentId,
  childName,
  effectiveParentId,
  initialEmergencySnack,
  initialSharedFood,
  onSaved,
}: SchoolDayFoodAdminSectionProps) {
  const [emergencySnack, setEmergencySnack] = useState<EmergencySnackPreference | ''>(
    initialEmergencySnack,
  )
  const [sharedFood, setSharedFood] = useState<SharedFoodPreference | ''>(initialSharedFood)
  const [savingFood, setSavingFood] = useState(false)
  const [foodError, setFoodError] = useState<string | null>(null)
  const notify = useNotify()

  async function handleSaveFood() {
    if (!emergencySnack || !sharedFood) {
      setFoodError('Select both preferences before saving')
      return
    }
    setSavingFood(true)
    setFoodError(null)
    const result = await adminSaveSchoolDayFoodPreferences(
      effectiveParentId,
      studentId,
      { emergencySnack, sharedFood },
    )
    setSavingFood(false)
    notify(result, {
      success: `School day food saved · ${childName}`,
      error: `Couldn't save school day food · ${childName}`,
      retry: () => void handleSaveFood(),
    })
    if (result.error) {
      setFoodError(result.error)
      return
    }
    onSaved({
      student_id: studentId,
      emergency_snack_preference: emergencySnack,
      shared_food_preference: sharedFood,
    })
  }

  return (
    <Panel
      id="prefs-school-day-food"
      title="School day food preferences"
      icon={<span className="text-lg">🍎</span>}
      tint="bg-[var(--sf-peach)] text-[#a2552e]"
    >
      <p className="-mt-2 mb-4 text-sm font-semibold text-[var(--sf-soft)]">
        Backup snacks and shared food during the school day.
      </p>
      <div className="grid gap-4 sm:grid-cols-2">
        <SelectField
          label="Emergency / backup snacks"
          value={emergencySnack}
          onChange={(v) => setEmergencySnack(v as EmergencySnackPreference)}
          options={EMERGENCY_SNACK_OPTIONS.map((o) => ({ value: o.value, label: o.label }))}
          placeholder="Select…"
        />
        <SelectField
          label="Shared food from families"
          value={sharedFood}
          onChange={(v) => setSharedFood(v as SharedFoodPreference)}
          options={SHARED_FOOD_OPTIONS.map((o) => ({ value: o.value, label: o.label }))}
          placeholder="Select…"
        />
      </div>
      {foodError && (
        <p role="alert" className="mt-3 text-sm font-bold text-[var(--sf-coral-deep)]">
          {foodError}
        </p>
      )}
      <button
        type="button"
        onClick={handleSaveFood}
        disabled={savingFood}
        aria-busy={savingFood || undefined}
        className={`${btnSageSm} mt-4 w-full sm:w-auto`}
      >
        {savingFood ? <Spinner /> : null}
        {savingFood ? 'Saving…' : 'Save school day food'}
      </button>
    </Panel>
  )
}

function ActivityCard({
  activity,
  pref,
  onChange,
}: {
  activity: Activity
  pref: ActivityPreference
  onChange: (patch: Partial<ActivityPreference>) => void
}) {
  const notesId = useId()
  return (
    <li className="rounded-[22px] bg-[var(--sf-cream)] p-4 ring-1 ring-[var(--sf-ink)]/[0.05]">
      <div className="mb-3 flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="font-extrabold text-[var(--sf-ink)]">{activity.title}</p>
          {activity.activity_date && (
            <p className="mt-0.5 text-xs font-bold text-[var(--sf-soft)]">{activity.activity_date}</p>
          )}
        </div>
        {pref.level && <LevelPill level={pref.level} />}
      </div>
      <div role="group" aria-label={`Participation · ${activity.title}`} className="mb-3 flex flex-wrap gap-2">
        {LEVELS.map((l) => {
          const isActive = pref.level === l.value
          return (
            <button
              key={l.value}
              type="button"
              aria-pressed={isActive}
              onClick={() => onChange({ level: isActive ? null : l.value })}
              className={`inline-flex min-h-10 items-center gap-1.5 rounded-full px-4 text-sm font-extrabold transition focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-[var(--sf-sky)] cursor-pointer ${
                isActive
                  ? 'bg-[var(--sf-sage)] text-white shadow-[0_3px_0_0_var(--sf-sage-deep)]'
                  : 'bg-white text-[var(--sf-ink)] ring-2 ring-[var(--sf-ink)]/10 hover:ring-[var(--sf-ink)]/25'
              }`}
            >
              {isActive ? <span aria-hidden="true">✓</span> : null}
              {l.label}
            </button>
          )
        })}
      </div>
      {pref.level !== null && (
        <>
          <label htmlFor={notesId} className="sr-only">
            Notes · {activity.title}
          </label>
          <textarea
            id={notesId}
            value={pref.notes}
            onChange={(e) => onChange({ notes: e.target.value })}
            placeholder="Notes (optional)"
            rows={2}
            className={`${inputCls} resize-y`}
          />
        </>
      )}
    </li>
  )
}

type Props = {
  effectiveParentId: string
  parentName: string | null
  parentEmail: string | null
  isSharedAccess: boolean
  ownerName: string | null
  data: FamilyPreferenceData
}

export function FamilyPreferencesClient({
  effectiveParentId,
  parentName,
  parentEmail,
  isSharedAccess,
  ownerName,
  data,
}: Props) {
  const {
    children,
    activities,
    paidDatesByStudent,
    savedPreferences,
    studentDefaults: initialStudentDefaults,
    schoolDayFoodPreferences: initialSchoolDayFoodPrefs,
  } = data

  const [selectedChildId, setSelectedChildId] = useState(children[0]?.id ?? '')
  const [defaults, setDefaults] = useState<StudentDefaultPreference[]>(initialStudentDefaults)
  const [schoolDayFoodPrefs, setSchoolDayFoodPrefs] = useState<SchoolDayFoodPreference[]>(
    initialSchoolDayFoodPrefs,
  )
  const [preferences, setPreferences] = useState<AllPreferences>(() =>
    buildInitialPreferences(children, activities, savedPreferences, initialStudentDefaults),
  )
  const [savingDefault, setSavingDefault] = useState(false)
  const [savingActivities, setSavingActivities] = useState(false)
  const [activitySaveStatus, setActivitySaveStatus] = useState<'idle' | 'success' | 'error'>('idle')
  const notify = useNotify()

  const selectedChild = children.find((c) => c.id === selectedChildId)
  const childName = selectedChild?.child_legal_name ?? 'child'
  const selectedFoodPref = schoolDayFoodPrefs.find((p) => p.student_id === selectedChildId)
  const foodFormKey = `${selectedChildId}:${selectedFoodPref?.emergency_snack_preference ?? ''}:${selectedFoodPref?.shared_food_preference ?? ''}`

  const visibleActivities = useMemo(
    () => getVisibleActivities(activities, selectedChildId, paidDatesByStudent),
    [activities, selectedChildId, paidDatesByStudent],
  )

  const savedActivityIds = useMemo(
    () =>
      new Set(
        savedPreferences
          .filter((s) => s.student_id === selectedChildId)
          .map((s) => s.activity_id),
      ),
    [savedPreferences, selectedChildId],
  )

  function handleSelectChild(childId: string) {
    setSelectedChildId(childId)
    setActivitySaveStatus('idle')
  }

  async function handleSetDefault(level: ParticipationLevel | null) {
    setSavingDefault(true)
    const result = await adminSetStudentDefaultPreference(
      effectiveParentId,
      selectedChildId,
      level,
    )
    notify(result, {
      success: `Auto-fill default saved · ${childName}`,
      successMessage: level ? LEVEL_LABELS[level] : 'Not set',
      error: `Couldn't save auto-fill default · ${childName}`,
      retry: () => void handleSetDefault(level),
    })
    if (!result.error) {
      setDefaults((prev) => {
        const without = prev.filter((d) => d.student_id !== selectedChildId)
        return level !== null
          ? [...without, { student_id: selectedChildId, participation_level: level }]
          : without
      })
      setPreferences((prev) => {
        const updated = { ...prev[selectedChildId] }
        for (const activityId of Object.keys(updated)) {
          if (!savedActivityIds.has(activityId)) {
            updated[activityId] = { ...updated[activityId], level }
          }
        }
        return { ...prev, [selectedChildId]: updated }
      })
    }
    setSavingDefault(false)
  }

  function updatePreference(
    childId: string,
    activityId: string,
    patch: Partial<ActivityPreference>,
  ) {
    setPreferences((prev) => ({
      ...prev,
      [childId]: {
        ...prev[childId],
        [activityId]: {
          ...prev[childId][activityId],
          ...patch,
        },
      },
    }))
    setActivitySaveStatus('idle')
  }

  async function handleSaveActivities() {
    setSavingActivities(true)
    setActivitySaveStatus('idle')
    const childPrefs = preferences[selectedChildId] ?? {}
    const entries: PreferenceEntry[] = visibleActivities.map((a) => ({
      activityId: a.id,
      level: childPrefs[a.id]?.level ?? null,
      notes: childPrefs[a.id]?.notes ?? '',
    }))
    const result = await adminSaveActivityPreferences(
      effectiveParentId,
      selectedChildId,
      entries,
    )
    setSavingActivities(false)
    setActivitySaveStatus(result.error ? 'error' : 'success')
    notify(result, {
      success: `Activity preferences saved · ${childName}`,
      error: `Couldn't save activity preferences · ${childName}`,
      retry: () => void handleSaveActivities(),
    })
  }

  const currentDefault = defaults.find((d) => d.student_id === selectedChildId)

  const backLink = (label: string) => (
    <Link href="/admin/preferences" className={`${linkSoft} inline-flex items-center gap-1.5 self-start`}>
      <ArrowLeft className="h-4 w-4" aria-hidden="true" />
      {label}
    </Link>
  )

  if (children.length === 0) {
    return (
      <EmptyState emoji="🧒" title="No children found for this family." action={backLink('Back to families')} />
    )
  }

  return (
    <div className="flex flex-col gap-6">
      {backLink('All families')}

      <AdminPageHeader
        title={parentName ?? 'Unnamed parent'}
        subtitle={
          parentEmail || (isSharedAccess && ownerName) ? (
            <>
              {parentEmail}
              {isSharedAccess && ownerName && (
                <span className="mt-1 block text-sm font-bold text-[var(--sf-sage-deep)]">
                  Shared access · data for {ownerName}
                </span>
              )}
            </>
          ) : undefined
        }
      />

      <PillTabs
        label="Children"
        value={selectedChildId}
        onChange={handleSelectChild}
        className="!mx-0 !px-0"
        options={children.map((child) => ({
          value: child.id,
          label: child.child_legal_name,
          icon: <PersonAvatar id={child.id} name={child.child_legal_name} src={child.profile_image_url} />,
        }))}
      />

      {selectedChild && (
        <div className="flex flex-col gap-5">
          <Panel
            id="prefs-auto-fill"
            title="Auto-fill default"
            icon={<span className="text-lg">✨</span>}
            tint="bg-[var(--sf-lav)] text-[#6b3f86]"
          >
            <p className="-mt-2 mb-4 text-sm font-semibold text-[var(--sf-soft)]">
              Pre-selects participation level for new activities for {selectedChild.child_legal_name}.
            </p>
            <div className="flex flex-wrap items-end gap-3">
              <div className="w-full sm:w-72">
                <SelectField
                  label="Participation level"
                  value={currentDefault?.participation_level ?? ''}
                  onChange={(val) => {
                    const level = val === '' ? null : (val as ParticipationLevel)
                    void handleSetDefault(level)
                  }}
                  options={LEVELS}
                  placeholder="— Not set —"
                  disabled={savingDefault}
                />
              </div>
              <div className="flex min-h-12 items-center gap-2">
                {savingDefault ? <Spinner /> : null}
                {currentDefault && <LevelPill level={currentDefault.participation_level}>Active</LevelPill>}
              </div>
            </div>
          </Panel>

          <SchoolDayFoodAdminSection
            key={foodFormKey}
            studentId={selectedChildId}
            childName={childName}
            effectiveParentId={effectiveParentId}
            initialEmergencySnack={selectedFoodPref?.emergency_snack_preference ?? ''}
            initialSharedFood={selectedFoodPref?.shared_food_preference ?? ''}
            onSaved={(saved) => {
              setSchoolDayFoodPrefs((prev) => {
                const without = prev.filter((p) => p.student_id !== saved.student_id)
                return [...without, saved]
              })
            }}
          />

          <Panel
            id="prefs-activities"
            title="Activity preferences"
            icon={<span className="text-lg">🎨</span>}
            tint="bg-[var(--sf-sky)] text-[#2d5d86]"
          >
            <p className="-mt-2 mb-4 text-sm font-semibold text-[var(--sf-soft)]">
              Upcoming activities on days {selectedChild.child_legal_name} is enrolled.
            </p>

            {visibleActivities.length === 0 ? (
              <PanelEmpty emoji="📅">No upcoming activities for this child&apos;s scheduled days.</PanelEmpty>
            ) : (
              <div className="flex flex-col gap-4">
                <ul className="flex flex-col gap-3">
                  {visibleActivities.map((activity) => (
                    <ActivityCard
                      key={activity.id}
                      activity={activity}
                      pref={preferences[selectedChildId]?.[activity.id] ?? { level: null, notes: '' }}
                      onChange={(patch) => updatePreference(selectedChildId, activity.id, patch)}
                    />
                  ))}
                </ul>

                <div className="flex flex-col-reverse gap-3 pt-1 sm:flex-row sm:items-center sm:justify-between">
                  <div aria-live="polite">
                    {activitySaveStatus === 'success' && (
                      <p className="text-sm font-extrabold text-[var(--sf-sage-deep)]">
                        Activity preferences saved
                      </p>
                    )}
                    {activitySaveStatus === 'error' && (
                      <p className="text-sm font-bold text-[var(--sf-coral-deep)]">
                        Failed to save. Try again.
                      </p>
                    )}
                  </div>
                  <button
                    type="button"
                    onClick={handleSaveActivities}
                    disabled={savingActivities}
                    aria-busy={savingActivities || undefined}
                    className={`${btnSageSm} w-full sm:w-auto`}
                  >
                    {savingActivities ? <Spinner /> : null}
                    {savingActivities ? 'Saving…' : 'Save activity preferences'}
                  </button>
                </div>
              </div>
            )}
          </Panel>
        </div>
      )}
    </div>
  )
}
