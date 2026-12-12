import { createHash } from 'crypto'
import { NextResponse } from 'next/server'
import { createAdminClient, createServerSupabaseClient } from '@/app/lib/supabase-server'
import { createErrorEmbed, sendDiscordNotification } from '@/app/lib/discord'
import { APPLY_STEPS } from '@/app/apply/reportSaveError'

const MESSAGE_LIMIT = 500

/**
 * Alerts staff when an application step fails to save in the browser, which
 * our own logs can't see. Signed-in applicants only; carries no form answers.
 * One account can raise at most three alerts per 15 minutes, and the same
 * step and message only once in that window.
 */
export async function POST(request: Request) {
  const supabase = await createServerSupabaseClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return NextResponse.json({ error: 'Not authenticated' }, { status: 401 })

  const body = await request.json().catch(() => null)
  const step = APPLY_STEPS.find((s) => s === body?.step)
  if (!step || typeof body?.message !== 'string') {
    return NextResponse.json({ error: 'Invalid report' }, { status: 400 })
  }

  const message = (body.message || 'Unknown error').slice(0, MESSAGE_LIMIT)
  const messageHash = createHash('sha256').update(message).digest('hex')

  const { data: claimed, error } = await createAdminClient().rpc('claim_apply_save_error_alert', {
    p_user_id: user.id,
    p_step: step,
    p_message_hash: messageHash,
  })

  if (error || claimed !== true) {
    if (error) console.error('claim_apply_save_error_alert:', error.message)
    return new NextResponse(null, { status: 204 })
  }

  await sendDiscordNotification(createErrorEmbed({
    context: `Application ${step} – Failed in the family's browser`,
    error: message,
    details: {
      Account: user.email ?? user.id,
      Browser: request.headers.get('user-agent') ?? 'Unknown',
    },
  }))

  return new NextResponse(null, { status: 204 })
}
