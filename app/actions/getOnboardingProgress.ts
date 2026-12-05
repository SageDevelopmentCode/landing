'use server'

import { createServerSupabaseClient, createAdminClient } from '@/app/lib/supabase-server'
import { resolveActingParentId } from '@/app/lib/parent-access'

export async function getOnboardingProgress(): Promise<string[]> {
  const supabase = await createServerSupabaseClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return []

  const adminClient = createAdminClient()
  // Matches saveOnboardingProgress: a linked account reads the owner's checklist.
  const actingParentId = await resolveActingParentId(user.id)
  const { data } = await adminClient
    .schema('parent_app')
    .from('onboarding_checklist')
    .select('completed')
    .eq('parent_id', actingParentId)
    .single()

  return data?.completed ?? []
}

export async function getOnboardingProgressForParent(parentId: string): Promise<string[]> {
  const adminClient = createAdminClient()
  const { data } = await adminClient
    .schema('parent_app')
    .from('onboarding_checklist')
    .select('completed')
    .eq('parent_id', parentId)
    .single()

  return data?.completed ?? []
}
