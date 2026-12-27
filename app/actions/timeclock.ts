'use server'

import { after } from 'next/server'
import { getCaller } from '@/app/lib/action-auth'
import { centralDateKey, centralDayRange } from '@/app/lib/central-date'
import { createAdminClient, createServerSupabaseClient } from '@/app/lib/supabase-server'
import { sendDiscordNotification, createTeacherClockInEmbed, createTeacherClockOutEmbed } from '@/app/lib/discord'

export type { ClockSession, SessionsByDay } from './teacherHours'

import type { ClockSession, SessionsByDay } from './teacherHours'

export type TimeclockTeacher = {
  id: string
  full_name: string | null
  profile_image_url: string | null
}

/**
 * The kiosk at /timeclock has no sign-in: the employee's code is the
 * credential. Teacher ids are not secret, so every kiosk action takes the code
 * as well and checks that it belongs to that employee.
 *
 * Kiosk actions throw on a database error, so the kiosk can tell "that failed"
 * from "nothing there".
 */
async function isEmployeeCode(
  adminClient: ReturnType<typeof createAdminClient>,
  userId: string,
  code: string,
): Promise<boolean> {
  if (!/^\d{5}$/.test(code)) return false
  const { data, error } = await adminClient
    .schema('admin')
    .from('users')
    .select('id')
    .eq('id', userId)
    .eq('employee_code', code)
    .in('role', ['teacher', 'super_admin'])
    .eq('is_deleted', false)
    .maybeSingle()
  if (error) throw new Error('Failed to check employee code')
  return !!data
}

// Public on purpose: this is the kiosk's sign-in step.
export async function lookupEmployeeByCode(code: string): Promise<TimeclockTeacher | null> {
  if (!/^\d{5}$/.test(code)) return null

  const adminClient = createAdminClient()
  const { data, error } = await adminClient
    .schema('admin')
    .from('users')
    .select('id, full_name, profile_image_url')
    .eq('employee_code', code)
    .in('role', ['teacher', 'super_admin'])
    .eq('is_deleted', false)
    .maybeSingle()

  if (error) throw new Error('Failed to look up employee code')
  if (!data) return null
  return {
    id: data.id,
    full_name: data.full_name ?? null,
    profile_image_url: (data as { id: string; full_name: string | null; profile_image_url?: string | null }).profile_image_url ?? null,
  }
}

export async function getTeacherSessionsByUserId(userId: string, code: string): Promise<SessionsByDay> {
  const adminClient = createAdminClient()
  if (!(await isEmployeeCode(adminClient, userId, code))) return {}

  // Newest first, so the row limit can only ever drop the oldest sessions.
  const { data, error } = await adminClient
    .schema('teachers')
    .from('clock_sessions')
    .select('id, clock_in_at, clock_out_at, note')
    .eq('teacher_id', userId)
    .order('clock_in_at', { ascending: false })

  if (error || !data) throw new Error('Failed to load clock sessions')

  const grouped: SessionsByDay = {}
  for (const row of [...data].reverse()) {
    const dateKey = centralDateKey(row.clock_in_at)
    if (!grouped[dateKey]) grouped[dateKey] = []
    grouped[dateKey].push(mapClockSessionRow(row))
  }
  return grouped
}

function mapClockSessionRow(row: {
  id: string
  clock_in_at: string
  clock_out_at: string | null
  note: string
}): ClockSession {
  return {
    id: row.id,
    clockInAt: row.clock_in_at,
    clockOutAt: row.clock_out_at ?? null,
    note: row.note ?? '',
  }
}

async function getOpenClockSessionForTeacher(
  adminClient: ReturnType<typeof createAdminClient>,
  userId: string,
): Promise<ClockSession | null> {
  const { data } = await adminClient
    .schema('teachers')
    .from('clock_sessions')
    .select('id, clock_in_at, clock_out_at, note')
    .eq('teacher_id', userId)
    .is('clock_out_at', null)
    .order('clock_in_at', { ascending: false })
    .limit(1)
    .maybeSingle()

  if (!data) return null
  return mapClockSessionRow(data)
}

export async function clockInByUserId(userId: string, teacherName: string | null, code: string): Promise<ClockSession | null> {
  const adminClient = createAdminClient()
  if (!(await isEmployeeCode(adminClient, userId, code))) return null

  const existing = await getOpenClockSessionForTeacher(adminClient, userId)
  if (existing) return existing

  const { data, error } = await adminClient
    .schema('teachers')
    .from('clock_sessions')
    .insert({ teacher_id: userId, clock_in_at: new Date().toISOString() })
    .select('id, clock_in_at, clock_out_at, note')
    .single()

  if (!error && data) {
    const session = mapClockSessionRow(data)

    // after() keeps the function alive until the message is sent.
    after(() =>
      sendDiscordNotification(
        createTeacherClockInEmbed({
          teacherName: teacherName ?? 'Unknown',
          clockInAt: session.clockInAt,
        }),
        process.env.DISCORD_EMPLOYEE_WEBHOOK_URL,
      ),
    )

    return session
  }

  return getOpenClockSessionForTeacher(adminClient, userId)
}

/**
 * Closes the session if it is still open and returns its clock-out time. If it
 * was already closed somewhere else, that earlier time is kept and returned.
 * Null when the session no longer exists.
 */
export async function clockOutByUserId(sessionId: string, userId: string, teacherName: string | null, code: string): Promise<string | null> {
  const now = new Date().toISOString()
  const adminClient = createAdminClient()
  if (!(await isEmployeeCode(adminClient, userId, code))) return null

  const { data: closed, error } = await adminClient
    .schema('teachers')
    .from('clock_sessions')
    .update({ clock_out_at: now })
    .eq('id', sessionId)
    .eq('teacher_id', userId)
    .is('clock_out_at', null)
    .select('clock_in_at')
    .maybeSingle()

  if (error) throw new Error('Failed to clock out')

  if (!closed) {
    const { data: existing, error: readError } = await adminClient
      .schema('teachers')
      .from('clock_sessions')
      .select('clock_out_at')
      .eq('id', sessionId)
      .eq('teacher_id', userId)
      .maybeSingle()
    if (readError) throw new Error('Failed to clock out')
    return existing?.clock_out_at ?? null
  }

  after(() =>
    sendDiscordNotification(
      createTeacherClockOutEmbed({
        teacherName: teacherName ?? 'Unknown',
        clockInAt: closed.clock_in_at,
        clockOutAt: now,
      }),
      process.env.DISCORD_EMPLOYEE_WEBHOOK_URL,
    ),
  )

  return now
}

/** False when the code does not match the employee. */
export async function updateSessionNoteByUserId(sessionId: string, note: string, userId: string, code: string): Promise<boolean> {
  const adminClient = createAdminClient()
  if (!(await isEmployeeCode(adminClient, userId, code))) return false
  const { error } = await adminClient
    .schema('teachers')
    .from('clock_sessions')
    .update({ note })
    .eq('id', sessionId)
    .eq('teacher_id', userId)
  if (error) throw new Error('Failed to save note')
  return true
}

/** False when the code does not match the employee. */
export async function deleteSessionByUserId(sessionId: string, userId: string, code: string): Promise<boolean> {
  const adminClient = createAdminClient()
  if (!(await isEmployeeCode(adminClient, userId, code))) return false
  const { error } = await adminClient
    .schema('teachers')
    .from('clock_sessions')
    .delete()
    .eq('id', sessionId)
    .eq('teacher_id', userId)
  if (error) throw new Error('Failed to delete session')
  return true
}

export type ClockSessionWithTeacher = {
  id: string
  teacher_id: string
  clock_in_at: string
  clock_out_at: string | null
  note: string | null
  created_at: string
  full_name: string | null
  profile_image_url: string | null
}

/** Sessions that started on a Central calendar day ("YYYY-MM-DD"), newest first. */
export async function getClockSessionsForDate(date: string): Promise<ClockSessionWithTeacher[]> {
  return getClockSessionsForRange(date, date)
}

/** Sessions that started on the Central calendar days `startDate` to `endDate`, newest first. */
export async function getClockSessionsForRange(startDate: string, endDate: string): Promise<ClockSessionWithTeacher[]> {
  if (!(await getCaller())?.isSuperAdmin) return []

  const adminClient = createAdminClient()

  const { from, before } = centralDayRange(startDate, endDate)

  const { data: sessions } = await adminClient
    .schema('teachers')
    .from('clock_sessions')
    .select('id, teacher_id, clock_in_at, clock_out_at, note, created_at')
    .gte('clock_in_at', from)
    .lt('clock_in_at', before)
    .order('clock_in_at', { ascending: false })

  if (!sessions || sessions.length === 0) return []

  const teacherIds = [...new Set((sessions as Array<{ teacher_id: string }>).map((s) => s.teacher_id))]
  const { data: users } = await adminClient
    .schema('admin')
    .from('users')
    .select('id, full_name, profile_image_url')
    .in('id', teacherIds)

  const userMap: Record<string, { full_name: string | null; profile_image_url: string | null }> = {}
  for (const u of (users ?? []) as Array<{ id: string; full_name: string | null; profile_image_url: string | null }>) {
    userMap[u.id] = { full_name: u.full_name, profile_image_url: u.profile_image_url }
  }

  return (sessions as Array<{
    id: string; teacher_id: string; clock_in_at: string
    clock_out_at: string | null; note: string | null; created_at: string
  }>).map((s) => ({
    ...s,
    full_name: userMap[s.teacher_id]?.full_name ?? null,
    profile_image_url: userMap[s.teacher_id]?.profile_image_url ?? null,
  }))
}

export async function updateClockSession(
  sessionId: string,
  clockInAt: string,
  clockOutAt: string | null,
): Promise<{ error?: string }> {
  const supabase = await createServerSupabaseClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return { error: 'Unauthorized' }

  const adminClient = createAdminClient()
  const { data: caller } = await adminClient
    .schema('admin')
    .from('users')
    .select('role')
    .eq('id', user.id)
    .single()

  if (caller?.role !== 'super_admin') return { error: 'Unauthorized' }

  if (clockOutAt && new Date(clockOutAt) <= new Date(clockInAt)) {
    return { error: 'Clock out must be after clock in' }
  }

  const { error } = await adminClient
    .schema('teachers')
    .from('clock_sessions')
    .update({ clock_in_at: clockInAt, clock_out_at: clockOutAt })
    .eq('id', sessionId)

  if (error) return { error: 'Failed to update session' }
  return {}
}

export async function deleteClockSession(sessionId: string): Promise<{ error?: string }> {
  const supabase = await createServerSupabaseClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return { error: 'Unauthorized' }

  const adminClient = createAdminClient()
  const { data: caller } = await adminClient
    .schema('admin')
    .from('users')
    .select('role')
    .eq('id', user.id)
    .single()

  if (caller?.role !== 'super_admin') return { error: 'Unauthorized' }

  const { error } = await adminClient
    .schema('teachers')
    .from('clock_sessions')
    .delete()
    .eq('id', sessionId)

  if (error) return { error: 'Failed to delete session' }
  return {}
}

export async function createClockSessionForTeacher(
  teacherId: string,
  clockInAt: string,
  clockOutAt: string | null,
  note: string | null,
): Promise<{ error?: string }> {
  const supabase = await createServerSupabaseClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return { error: 'Unauthorized' }

  const adminClient = createAdminClient()
  const { data: caller } = await adminClient
    .schema('admin')
    .from('users')
    .select('role')
    .eq('id', user.id)
    .single()

  if (caller?.role !== 'super_admin') return { error: 'Unauthorized' }

  if (clockOutAt && new Date(clockOutAt) <= new Date(clockInAt)) {
    return { error: 'Clock out must be after clock in' }
  }

  const { error } = await adminClient
    .schema('teachers')
    .from('clock_sessions')
    .insert({ teacher_id: teacherId, clock_in_at: clockInAt, clock_out_at: clockOutAt, note: note ?? '' })

  if (error) {
    console.error('[createClockSessionForTeacher]', error)
    return { error: error.message ?? 'Failed to create session' }
  }
  return {}
}

export async function setEmployeeCode(teacherId: string, code: string): Promise<{ error?: string }> {
  // Validate caller is super_admin
  const supabase = await createServerSupabaseClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return { error: 'Unauthorized' }

  const adminClient = createAdminClient()
  const { data: caller } = await adminClient
    .schema('admin')
    .from('users')
    .select('role')
    .eq('id', user.id)
    .single()

  if (caller?.role !== 'super_admin') return { error: 'Unauthorized' }

  if (!/^\d{5}$/.test(code)) return { error: 'Code must be exactly 5 digits' }

  const { error } = await adminClient
    .schema('admin')
    .from('users')
    .update({ employee_code: code })
    .eq('id', teacherId)

  if (error) {
    if (error.code === '23505') return { error: 'That code is already assigned to another employee' }
    return { error: 'Failed to save code' }
  }

  return {}
}
