import { notFound } from 'next/navigation'
import { createAdminClient } from '@/app/lib/supabase-server'
import { resolveEffectiveParentId } from '@/app/admin/impersonate/resolveEffectiveParentId'
import {
  loadEnrolledFamilies,
  loadFamilyPreferenceData,
} from './loadFamilyPreferenceData'
import { FamilyPickerClient } from './FamilyPickerClient'
import { FamilyPreferencesClient } from './FamilyPreferencesClient'
import { AdminPage, AdminPageHeader } from '../_garden/AdminPage'

export default async function PreferencesPage({
  searchParams,
}: {
  searchParams: Promise<{ parentId?: string }>
}) {
  const { parentId } = await searchParams

  if (!parentId) {
    const families = await loadEnrolledFamilies()

    return (
      <AdminPage width="wide">
        <AdminPageHeader
          title="Family Preferences"
          subtitle={
            <>
              {families.length} enrolled famil{families.length !== 1 ? 'ies' : 'y'} · Select a family to edit preferences
            </>
          }
        />
        <FamilyPickerClient families={families} />
      </AdminPage>
    )
  }

  const adminClient = createAdminClient()
  const { effectiveParentId, isSharedAccess, ownerName } =
    await resolveEffectiveParentId(parentId)

  const [{ data: parentUser }, data] = await Promise.all([
    adminClient
      .schema('admin')
      .from('users')
      .select('full_name, email')
      .eq('id', parentId)
      .single(),
    loadFamilyPreferenceData(effectiveParentId),
  ])

  if (!parentUser) notFound()

  return (
    <AdminPage>
      <FamilyPreferencesClient
        effectiveParentId={effectiveParentId}
        parentName={parentUser.full_name}
        parentEmail={(parentUser.email as string | null) ?? null}
        isSharedAccess={isSharedAccess}
        ownerName={ownerName}
        data={data}
      />
    </AdminPage>
  )
}
