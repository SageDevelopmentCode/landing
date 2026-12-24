'use server'
import { createAdminClient } from '@/app/lib/supabase-server'
import { assertSuperAdmin } from '@/app/lib/assertSuperAdmin'

const FULL_TIME_PROGRAMS = ['school_year_26_27', 'both']

/** Moves one child between the founding and the current full-time tuition rate. */
export async function updateApplicationTuitionPricing(
  id: string,
  useUpdated: boolean,
) {
  const auth = await assertSuperAdmin()
  if (!auth.ok) return { success: false, error: auth.error }

  const adminClient = createAdminClient()

  const { data: app, error: fetchError } = await adminClient
    .schema('parent_app')
    .from('applications')
    .select('id, program')
    .eq('id', id)
    .single()

  if (fetchError || !app) {
    return { success: false, error: fetchError?.message ?? 'Application not found' }
  }

  if (!FULL_TIME_PROGRAMS.includes(app.program ?? '')) {
    return { success: false, error: 'Only full-time school year applications have a tuition rate' }
  }

  const { error } = await adminClient
    .schema('parent_app')
    .from('applications')
    .update({
      use_updated_tuition_pricing: useUpdated,
      updated_at: new Date().toISOString(),
    })
    .eq('id', id)

  if (error) return { success: false, error: error.message }
  return { success: true }
}
