'use server'

import { createServerSupabaseClient, createAdminClient } from '@/app/lib/supabase-server'
import { sendZohoEmail, buildDashboardInviteEmail } from '@/app/lib/zoho'
import { sendDiscordNotification, createErrorEmbed } from '@/app/lib/discord'

const SITE_URL = process.env.NEXT_PUBLIC_SITE_URL ?? 'https://sagefield.co'

type AdminClient = ReturnType<typeof createAdminClient>

/** The main account this user has active dashboard access to, if any. */
async function activeOwnerOf(adminClient: AdminClient, userId: string): Promise<string | null> {
  const { data } = await adminClient
    .schema('parent_app')
    .from('dashboard_access_grants')
    .select('owner_id')
    .eq('grantee_id', userId)
    .eq('status', 'active')
    .limit(1)
  return data?.[0]?.owner_id ?? null
}

function reportMessagingError(context: string, error: string, details: Record<string, string>) {
  console.error(`[dashboard-access] ${context}:`, error)
  void sendDiscordNotification(createErrorEmbed({ context, error, details })).catch(() => {})
}

/**
 * Takes channel memberships away from a revoked grantee when they only had them through the
 * grant: a parent with no enrolled child of their own and no other active grant. They lose the
 * default (school-wide) channels and any channel the main account is in, except channels they
 * created themselves. Staff and parents with their own enrollment keep every membership.
 */
async function removeGrantOnlyChannelMemberships(adminClient: AdminClient, ownerId: string, granteeId: string) {
  const [{ data: profile }, { data: ownEnrollment }, otherOwner] = await Promise.all([
    adminClient.schema('admin').from('users').select('role').eq('id', granteeId).maybeSingle(),
    adminClient
      .schema('parent_app')
      .from('applications')
      .select('id')
      .eq('user_id', granteeId)
      .eq('status', 'enrolled')
      .limit(1),
    activeOwnerOf(adminClient, granteeId),
  ])
  if (profile && profile.role !== 'parent') return
  if ((ownEnrollment ?? []).length > 0 || otherOwner) return

  const [{ data: defaults }, { data: ownerMemberships }, { data: created }] = await Promise.all([
    adminClient.schema('messaging').from('channels').select('id').eq('is_default', true),
    adminClient.schema('messaging').from('channel_members').select('channel_id').eq('user_id', ownerId),
    adminClient.schema('messaging').from('channels').select('id').eq('created_by', granteeId),
  ])
  const keep = new Set((created ?? []).map((c) => c.id as string))
  const channelIds = [
    ...new Set([
      ...(defaults ?? []).map((c) => c.id as string),
      ...(ownerMemberships ?? []).map((m) => m.channel_id as string),
    ]),
  ].filter((id) => !keep.has(id))
  if (channelIds.length === 0) return

  const { error } = await adminClient
    .schema('messaging')
    .from('channel_members')
    .delete()
    .eq('user_id', granteeId)
    .in('channel_id', channelIds)
  if (error) reportMessagingError('revokeDashboardAccess – remove channel memberships', error.message, { ownerId, granteeId })
}

export async function inviteForDashboardAccess(invitedEmail: string) {
  const supabase = await createServerSupabaseClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return { error: 'Not authenticated' }

  const normalizedEmail = invitedEmail.trim().toLowerCase()
  if (normalizedEmail === user.email?.toLowerCase()) {
    return { error: 'You cannot invite yourself.' }
  }

  const adminClient = createAdminClient()

  // A linked account can't share the dashboard onward: only the main account invites.
  if (await activeOwnerOf(adminClient, user.id)) {
    return { error: 'Only the main account holder can invite someone to this dashboard.' }
  }

  // Re-inviting would reset an active grant to pending without taking the person out of
  // conversations and channels: they already have access, so there's nothing to send.
  const { data: existing } = await adminClient
    .schema('parent_app')
    .from('dashboard_access_grants')
    .select('status')
    .eq('owner_id', user.id)
    .eq('invited_email', normalizedEmail)
    .maybeSingle()
  if (existing?.status === 'active') {
    return { error: 'This person already has access to your dashboard.' }
  }

  const { data: ownerUser } = await adminClient
    .schema('admin')
    .from('users')
    .select('full_name')
    .eq('id', user.id)
    .single()

  const ownerName = ownerUser?.full_name ?? 'A Sage Field parent'

  const newToken = crypto.randomUUID()

  const { error: upsertError } = await adminClient
    .schema('parent_app')
    .from('dashboard_access_grants')
    .upsert(
      {
        owner_id: user.id,
        invited_email: normalizedEmail,
        token: newToken,
        status: 'pending',
        grantee_id: null,
        accepted_at: null,
        revoked_at: null,
      },
      { onConflict: 'owner_id,invited_email' }
    )

  if (upsertError) return { error: upsertError.message }

  const { data: grantRow } = await adminClient
    .schema('parent_app')
    .from('dashboard_access_grants')
    .select('token')
    .eq('owner_id', user.id)
    .eq('invited_email', normalizedEmail)
    .single()

  if (!grantRow) return { error: 'Failed to retrieve invite token.' }

  const nextPath = `/accept-dashboard-invite?token=${grantRow.token}`
  const { data: linkData, error: linkError } = await adminClient.auth.admin.generateLink({
    type: 'magiclink',
    email: normalizedEmail,
    options: {
      redirectTo: `${SITE_URL}/auth/callback?next=${encodeURIComponent(nextPath)}`,
    },
  })

  if (linkError || !linkData?.properties?.action_link) {
    return { error: linkError?.message ?? 'Failed to generate invite link.' }
  }

  const { data: approvedApps } = await adminClient
    .schema('parent_app')
    .from('applications')
    .select('student_id')
    .eq('user_id', user.id)
    .eq('approved', true)

  const studentIds = (approvedApps ?? [])
    .map((a) => a.student_id)
    .filter((id): id is string => id !== null)

  let studentNames: string[] = []
  if (studentIds.length > 0) {
    const { data: students } = await adminClient
      .schema('admin')
      .from('students')
      .select('child_legal_name')
      .in('id', studentIds)
    studentNames = (students ?? []).map((s) => s.child_legal_name).filter(Boolean) as string[]
  }

  const { subject, content } = await buildDashboardInviteEmail({
    ownerName,
    inviteLink: linkData.properties.action_link,
    studentNames,
  })

  const { error: emailError } = await sendZohoEmail({
    toAddress: normalizedEmail,
    subject,
    content,
  })

  if (emailError) return { error: `Invite created but email failed: ${emailError}` }

  return { success: true }
}

export async function acceptDashboardInvite(token: string) {
  const supabase = await createServerSupabaseClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return { error: 'Not authenticated' }

  const adminClient = createAdminClient()

  const { data: grant } = await adminClient
    .schema('parent_app')
    .from('dashboard_access_grants')
    .select('id, owner_id, invited_email')
    .eq('token', token)
    .eq('status', 'pending')
    .maybeSingle()

  if (!grant) return { error: 'Invalid or expired invite.' }

  if (grant.owner_id === user.id) {
    return { error: "You can't accept an invite to your own dashboard." }
  }

  const signedInEmail = user.email?.trim().toLowerCase() ?? ''
  if (!signedInEmail || signedInEmail !== grant.invited_email.trim().toLowerCase()) {
    return { error: 'This invite was sent to a different email address. Sign in with that email to accept it.' }
  }

  const currentOwner = await activeOwnerOf(adminClient, user.id)
  if (currentOwner && currentOwner !== grant.owner_id) {
    return { error: 'This account already has access to another family dashboard.' }
  }

  const { data: ownGrantees } = await adminClient
    .schema('parent_app')
    .from('dashboard_access_grants')
    .select('id')
    .eq('owner_id', user.id)
    .eq('status', 'active')
    .limit(1)
  if ((ownGrantees ?? []).length > 0) {
    return { error: "This account already shares its own dashboard, so it can't be linked to another one." }
  }

  const { data: accepted, error: updateError } = await adminClient
    .schema('parent_app')
    .from('dashboard_access_grants')
    .update({
      grantee_id: user.id,
      status: 'active',
      accepted_at: new Date().toISOString(),
    })
    .eq('id', grant.id)
    .eq('status', 'pending')
    .select('id')

  if (updateError) return { error: updateError.message }
  if (!accepted?.length) return { error: 'Invalid or expired invite.' }

  const { data: existingAdminUser } = await adminClient
    .schema('admin')
    .from('users')
    .select('id')
    .eq('id', user.id)
    .maybeSingle()

  if (!existingAdminUser) {
    await adminClient
      .schema('admin')
      .from('users')
      .insert({
        id: user.id,
        email: user.email ?? grant.invited_email,
        role: 'parent',
      })
  }

  // Join the main account's teacher conversations (household threads + direct staff threads).
  const { error: joinError } = await adminClient.rpc('add_grantee_to_owner_conversations', {
    p_owner_id: grant.owner_id,
    p_grantee_id: user.id,
  })
  if (joinError) {
    reportMessagingError('acceptDashboardInvite – add_grantee_to_owner_conversations', joinError.message, {
      ownerId: grant.owner_id,
      granteeId: user.id,
    })
  }

  return { success: true }
}

export async function revokeDashboardAccess(grantId: string) {
  const supabase = await createServerSupabaseClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return { error: 'Not authenticated' }

  const adminClient = createAdminClient()

  const { data: grant } = await adminClient
    .schema('parent_app')
    .from('dashboard_access_grants')
    .select('owner_id, grantee_id, status')
    .eq('id', grantId)
    .maybeSingle()

  if (!grant) return { error: 'Grant not found.' }
  if (grant.owner_id !== user.id) return { error: 'Not authorized.' }

  const { error } = await adminClient
    .schema('parent_app')
    .from('dashboard_access_grants')
    .update({ status: 'revoked', revoked_at: new Date().toISOString() })
    .eq('id', grantId)

  if (error) return { error: error.message }

  // Take the grantee out of the main account's conversations and grant-only channels.
  if (grant.status === 'active' && grant.grantee_id) {
    const { error: leaveError } = await adminClient.rpc('remove_grantee_from_owner_conversations', {
      p_owner_id: grant.owner_id,
      p_grantee_id: grant.grantee_id,
    })
    if (leaveError) {
      reportMessagingError('revokeDashboardAccess – remove_grantee_from_owner_conversations', leaveError.message, {
        ownerId: grant.owner_id,
        granteeId: grant.grantee_id,
      })
    }
    await removeGrantOnlyChannelMemberships(adminClient, grant.owner_id, grant.grantee_id)
  }

  return { success: true }
}

export async function listDashboardGrants() {
  const supabase = await createServerSupabaseClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return { error: 'Not authenticated', grants: [] }

  const adminClient = createAdminClient()

  const { data, error } = await adminClient
    .schema('parent_app')
    .from('dashboard_access_grants')
    .select('id, invited_email, grantee_id, status, created_at, accepted_at')
    .eq('owner_id', user.id)
    .order('created_at', { ascending: false })

  if (error) return { error: error.message, grants: [] }
  return { grants: data ?? [] }
}
