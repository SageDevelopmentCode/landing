'use server'
import { assertSuperAdmin } from '@/app/lib/assertSuperAdmin'
import { createAdminClient } from '@/app/lib/supabase-server'

/** Super admins only: server actions are public endpoints. */
export async function fetchBudgetParents() {
  const auth = await assertSuperAdmin()
  if (!auth.ok) return []

  const { data, error } = await createAdminClient()
    .schema('admin')
    .from('users')
    .select('id, full_name, email, g1_cell_phone')
    .eq('is_deleted', false)
    .order('full_name')
  if (error) return []
  return data ?? []
}
