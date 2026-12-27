'use server'
import { createAdminClient } from '@/app/lib/supabase-server'
import { assertSuperAdmin } from '@/app/lib/assertSuperAdmin'
import { fetchAllRows } from '@/app/lib/budget/fetch-all'

/** Every payment, newest first. Super admins only: server actions are public endpoints. */
export async function getStripeTransactions() {
  const auth = await assertSuperAdmin()
  if (!auth.ok) throw new Error(auth.error)

  const client = createAdminClient()
  const { data, error } = await fetchAllRows((from, to) =>
    client
      .schema('billing')
      .from('stripe_transactions')
      .select('*')
      .eq('is_deleted', false)
      .order('created_at', { ascending: false })
      .order('id')
      .range(from, to),
  )
  if (error) throw new Error(error.message)
  return data ?? []
}
