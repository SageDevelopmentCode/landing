import { NextResponse } from 'next/server'
import { createServerSupabaseClient } from '@/app/lib/supabase-server'
import { createErrorEmbed, sendDiscordNotification } from '@/app/lib/discord'
import { APPLY_STEPS } from '@/app/apply/reportSaveError'

/**
 * Alerts staff when an application step fails to save in the browser, which
 * our own logs can't see. Signed-in applicants only; carries no form answers.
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

  await sendDiscordNotification(createErrorEmbed({
    context: `Application ${step} – Failed in the family's browser`,
    error: body.message || 'Unknown error',
    details: {
      Account: user.email ?? user.id,
      Browser: request.headers.get('user-agent') ?? 'Unknown',
    },
  }))

  return new NextResponse(null, { status: 204 })
}
