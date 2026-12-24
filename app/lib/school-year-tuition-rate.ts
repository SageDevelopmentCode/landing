import { createAdminClient } from '@/app/lib/supabase-server'
import { schoolYearTuitionCents } from '@/shared/billing/school-year'

/** Shown when a stale tab or an old app version sends an amount that isn't the child's current rate. */
export const TUITION_RATE_CHANGED_ERROR =
  'Your tuition rate has changed. Please refresh or update the app and try again.'

/**
 * Monthly full-time tuition in cents for each enrolled child, from their
 * application's grade and rate flag. Children without an enrolled full-time
 * application are missing from the result. Throws if the lookup fails.
 */
export async function getSchoolYearTuitionRates(
  studentIds: string[],
): Promise<Record<string, number>> {
  if (studentIds.length === 0) return {}
  const { data, error } = await createAdminClient()
    .schema('parent_app')
    .from('applications')
    .select('student_id, child_grade, program, use_updated_tuition_pricing')
    .in('student_id', studentIds)
    .in('program', ['school_year_26_27', 'both'])
    .eq('status', 'enrolled')
    .eq('approved', true)
  if (error) throw error

  // A school-year application wins over a "both" one, as in the billing pages.
  const rows = [...(data ?? [])].sort(
    (a, b) => Number(a.program === 'school_year_26_27') - Number(b.program === 'school_year_26_27'),
  )
  const rates: Record<string, number> = {}
  for (const row of rows) {
    if (row.student_id) {
      rates[row.student_id] = schoolYearTuitionCents(row.child_grade, row.use_updated_tuition_pricing)
    }
  }
  return rates
}
