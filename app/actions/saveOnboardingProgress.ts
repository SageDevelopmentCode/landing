'use server'

import { createServerSupabaseClient, createAdminClient } from '@/app/lib/supabase-server'
import { resolveActingParentId } from '@/app/lib/parent-access'

export async function saveOnboardingProgress(completed: string[]) {
  const supabase = await createServerSupabaseClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return { error: 'Not authenticated' }

  const adminClient = createAdminClient()
  // The checklist belongs to the household: a linked account updates the owner's.
  const actingParentId = await resolveActingParentId(user.id)
  const { error } = await adminClient
    .schema('parent_app')
    .from('onboarding_checklist')
    .upsert(
      { parent_id: actingParentId, completed, updated_at: new Date().toISOString() },
      { onConflict: 'parent_id' }
    )

  if (error) return { error: error.message }
  return { ok: true }
}
