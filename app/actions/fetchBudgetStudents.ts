'use server'
import { assertSuperAdmin } from '@/app/lib/assertSuperAdmin'
import { createAdminClient } from '@/app/lib/supabase-server'

/** Super admins only: server actions are public endpoints. */
export async function fetchBudgetStudents() {
  const auth = await assertSuperAdmin()
  if (!auth.ok) return []

  const { data, error } = await createAdminClient()
    .schema('admin')
    .from('students')
    .select('id, child_legal_name')
    .eq('is_deleted', false)
    .order('child_legal_name')
  if (error) return []
  return data ?? []
}
