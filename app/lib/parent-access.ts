import { createAdminClient } from '@/app/lib/supabase-server'

export async function resolveActingParentId(userId: string): Promise<string> {
  const adminClient = createAdminClient()
  const { data: grant } = await adminClient
    .schema('parent_app')
    .from('dashboard_access_grants')
    .select('owner_id')
    .eq('grantee_id', userId)
    .eq('status', 'active')
    // A user can be a grantee of more than one owner; pick the oldest grant
    // deterministically instead of letting maybeSingle() error out.
    .order('accepted_at', { ascending: true, nullsFirst: false })
    .order('created_at', { ascending: true })
    .limit(1)
    .maybeSingle()

  return grant?.owner_id ?? userId
}

export async function assertCanActAsParent(
  userId: string,
  parentId: string
): Promise<{ error?: string }> {
  if (parentId === userId) return {}

  const adminClient = createAdminClient()
  const { data: grant } = await adminClient
    .schema('parent_app')
    .from('dashboard_access_grants')
    .select('id')
    .eq('grantee_id', userId)
    .eq('owner_id', parentId)
    .eq('status', 'active')
    .limit(1)
    .maybeSingle()

  if (!grant) return { error: 'Unauthorized' }
  return {}
}

export async function assertStudentBelongsToParent(
  studentId: string,
  parentId: string
): Promise<{ error?: string }> {
  if (!studentId?.trim()) return { error: 'Missing student ID' }

  const adminClient = createAdminClient()
  const { data: app } = await adminClient
    .schema('parent_app')
    .from('applications')
    .select('id')
    .eq('user_id', parentId)
    .eq('student_id', studentId)
    .eq('approved', true)
    .limit(1)
    .maybeSingle()

  if (!app) return { error: 'Unauthorized' }
  return {}
}

export type HouseholdMember = {
  userId: string
  email: string | null
  fullName: string | null
  pushToken: string | null
  isOwner: boolean
}

/**
 * Everyone who should hear about a family: the owner plus every account the
 * owner has given active dashboard access to. Keyed by owner id. Owners with
 * no admin.users row still get an entry (with just their grantees).
 */
export async function getHouseholdMembers(
  ownerIds: string[]
): Promise<Map<string, HouseholdMember[]>> {
  const ids = [...new Set(ownerIds.filter(Boolean))]
  const result = new Map<string, HouseholdMember[]>()
  if (ids.length === 0) return result

  const adminClient = createAdminClient()
  const { data: grants, error: grantsError } = await adminClient
    .schema('parent_app')
    .from('dashboard_access_grants')
    .select('owner_id, grantee_id')
    .in('owner_id', ids)
    .eq('status', 'active')
    .not('grantee_id', 'is', null)
  if (grantsError) {
    console.error('[getHouseholdMembers] grants lookup failed', grantsError)
  }

  const granteeIdsByOwner = new Map<string, string[]>()
  for (const g of grants ?? []) {
    if (!g.grantee_id || g.grantee_id === g.owner_id) continue
    const list = granteeIdsByOwner.get(g.owner_id) ?? []
    list.push(g.grantee_id)
    granteeIdsByOwner.set(g.owner_id, list)
  }

  const userIds = [...new Set([...ids, ...[...granteeIdsByOwner.values()].flat()])]
  const { data: users, error: usersError } = await adminClient
    .schema('admin')
    .from('users')
    .select('id, email, full_name, push_token, is_deleted')
    .in('id', userIds)
  if (usersError) {
    console.error('[getHouseholdMembers] users lookup failed', usersError)
  }
  const usersById = new Map((users ?? []).map((u) => [u.id as string, u]))

  for (const ownerId of ids) {
    const members: HouseholdMember[] = []
    const seenEmails = new Set<string>()
    const push = (userId: string, isOwner: boolean) => {
      const u = usersById.get(userId)
      if (!u || u.is_deleted) return
      const email = (u.email as string | null)?.trim() || null
      const key = email?.toLowerCase()
      if (key && seenEmails.has(key)) return
      if (key) seenEmails.add(key)
      members.push({
        userId,
        email,
        fullName: (u.full_name as string | null)?.trim() || null,
        pushToken: (u.push_token as string | null) ?? null,
        isOwner,
      })
    }
    push(ownerId, true)
    for (const granteeId of granteeIdsByOwner.get(ownerId) ?? []) push(granteeId, false)
    result.set(ownerId, members)
  }
  return result
}

/**
 * The addresses a family email should go to: the given primary address(es)
 * first (e.g. g1_email or a Stripe payer email), then every active grantee's
 * email, case-insensitively de-duplicated. Primary addresses are always kept,
 * even when the owner has no admin.users row.
 */
export async function getHouseholdEmails(
  ownerId: string | null | undefined,
  primaryEmails: Array<string | null | undefined>
): Promise<string[]> {
  const out: string[] = []
  const seen = new Set<string>()
  const add = (email: string | null | undefined) => {
    const trimmed = email?.trim()
    if (!trimmed) return
    const key = trimmed.toLowerCase()
    if (seen.has(key)) return
    seen.add(key)
    out.push(trimmed)
  }
  primaryEmails.forEach(add)
  if (ownerId) {
    const members = (await getHouseholdMembers([ownerId])).get(ownerId) ?? []
    for (const m of members) if (!m.isOwner) add(m.email)
  }
  return out
}
