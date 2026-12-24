'use server'
import { createServerSupabaseClient, createAdminClient } from '@/app/lib/supabase-server'
import { sendDiscordNotification, createErrorEmbed } from '@/app/lib/discord'
import { APPLICATION_LOCKED_ERROR } from '@/app/lib/application-edits'

// The fields a parent can change in the application sheet. The sheet sends the
// whole row, so anything else (status, approved, student_id, admin_tags,
// registration_fee_paid, ...) is dropped here rather than written.
const PARENT_EDITABLE_FIELDS = new Set([
  'program', 'drop_in_program', 'child_legal_name', 'preferred_name', 'dob_month', 'dob_day', 'dob_year', 'child_grade',
  'address_street', 'address_city', 'address_state', 'address_zip', 'is_homeschooled', 'previous_schools_list',
  'special_interests',
  'g1_full_name', 'g1_relationship', 'g1_email', 'g1_cell_phone', 'g1_work_phone', 'g1_preferred_contact',
  'g1_lives_with_child', 'g1_has_custody',
  'g2_full_name', 'g2_relationship', 'g2_email', 'g2_cell_phone', 'g2_work_phone', 'g2_preferred_contact',
  'g2_lives_with_child', 'g2_has_custody', 'has_custody_orders',
  'medical_conditions_description', 'allergies_description', 'emergency_medications_description', 'history_flags',
  'needs_aide',
  'learning_style', 'strengths_interests', 'current_challenges', 'dysregulation_response', 'regulation_strategies',
  'activities_to_avoid',
])

export async function updateApplication(applicationId: string, fields: Record<string, string | null>) {
  const supabase = await createServerSupabaseClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return { error: 'Not authenticated' }

  const editable = Object.fromEntries(Object.entries(fields).filter(([key]) => PARENT_EDITABLE_FIELDS.has(key)))

  const { data, error } = await createAdminClient()
    .schema('parent_app')
    .from('applications')
    .update({ ...editable, updated_at: new Date().toISOString() })
    .eq('id', applicationId)
    .eq('user_id', user.id)
    .eq('approved', false)
    .select()
    .maybeSingle()

  if (error) {
    void sendDiscordNotification(createErrorEmbed({ context: 'updateApplication – DB Update', error: error.message, details: { applicationId, userId: user.id } })).catch(() => {})
    return { error: error.message }
  }
  if (!data) return { error: APPLICATION_LOCKED_ERROR }
  return { data }
}
