/**
 * Server actions are public POST endpoints: anyone holding an action id can
 * call one with any arguments. These tests call the messaging and dashboard
 * actions directly (no UI) as a signed-out visitor, as an unrelated parent,
 * and as the real users, and check that only the real users get data.
 *
 * Runs against the local e2e stack only (scripts/run-e2e.sh): it seeds a DM
 * thread and a channel through the local service role and removes them after.
 */
import { test, expect, request as pwRequest, type APIRequestContext } from '@playwright/test'
import { createClient, type SupabaseClient } from '@supabase/supabase-js'
import fs from 'fs'
import path from 'path'
import { E2E_STUDENT_IDS, TEST_USERS } from './helpers/constants'

const ROOT = path.join(__dirname, '..')
const AUTH_DIR = path.join(__dirname, '.auth')
const BASE_URL = process.env.PLAYWRIGHT_BASE_URL ?? `http://127.0.0.1:${process.env.E2E_PORT ?? '3100'}`

type ActionName =
  | 'getConversations'
  | 'getMessages'
  | 'getConversationParticipants'
  | 'createConversation'
  | 'searchUsers'
  | 'markMessagesRead'
  | 'getTeachersAndAdmins'
  | 'getChannels'
  | 'getChannelMessages'
  | 'getChannelMembers'
  | 'getSenderProfile'
  | 'joinChannel'
  | 'createChannel'
  | 'getDashboardSnapshot'
  | 'sendMessage'
  | 'getAllConversations'
  | 'getConversationMessages'
  | 'updateApplication'
  | 'saveApplicationStep1'
  | 'saveQuickApplyStep1'
  | 'getTeacherSessionsByUserId'
  | 'deleteSessionByUserId'
  | 'clockOutByUserId'
  | 'getClockSessionsForDate'
  | 'saveEnrollmentSignature'

const ACTION_FILES: Record<ActionName, string> = {
  getConversations: 'app/parent/messages/actions.ts',
  getMessages: 'app/parent/messages/actions.ts',
  getConversationParticipants: 'app/parent/messages/actions.ts',
  createConversation: 'app/parent/messages/actions.ts',
  searchUsers: 'app/parent/messages/actions.ts',
  markMessagesRead: 'app/parent/messages/actions.ts',
  getTeachersAndAdmins: 'app/parent/messages/actions.ts',
  getChannels: 'app/messages/channel-actions.ts',
  getChannelMessages: 'app/messages/channel-actions.ts',
  getChannelMembers: 'app/messages/channel-actions.ts',
  getSenderProfile: 'app/messages/channel-actions.ts',
  joinChannel: 'app/messages/channel-actions.ts',
  createChannel: 'app/messages/channel-actions.ts',
  getDashboardSnapshot: 'app/actions/getDashboardSnapshot.ts',
  sendMessage: 'app/parent/messages/actions.ts',
  getAllConversations: 'app/admin/moderation/actions.ts',
  getConversationMessages: 'app/admin/moderation/actions.ts',
  updateApplication: 'app/actions/updateApplication.ts',
  saveApplicationStep1: 'app/actions/saveApplicationStep1.ts',
  saveQuickApplyStep1: 'app/actions/saveQuickApplyStep1.ts',
  getTeacherSessionsByUserId: 'app/actions/timeclock.ts',
  deleteSessionByUserId: 'app/actions/timeclock.ts',
  clockOutByUserId: 'app/actions/timeclock.ts',
  getClockSessionsForDate: 'app/actions/timeclock.ts',
  saveEnrollmentSignature: 'app/actions/saveEnrollmentSignature.ts',
}

/**
 * action name -> { id, route } read from the production build's manifest.
 * Next.js only runs an action from a page whose bundle includes it, so each
 * action is posted to one of those pages. A non-admin page without dynamic
 * segments is preferred: the auth proxy redirects /admin for non-admins, which
 * would test the proxy rather than the action's own check. (The proxy does not
 * stop a signed-out POST to /parent/... pages, which is why the checks matter.)
 */
function loadActions(): Record<ActionName, { id: string; route: string }> {
  const manifestPath = path.join(ROOT, '.next/server/server-reference-manifest.json')
  const manifest = JSON.parse(fs.readFileSync(manifestPath, 'utf8')) as {
    node: Record<string, { workers: Record<string, unknown>; filename?: string; exportedName?: string }>
  }
  const out = {} as Record<ActionName, { id: string; route: string }>
  for (const [id, entry] of Object.entries(manifest.node)) {
    const name = entry.exportedName as ActionName | undefined
    if (!name || !(name in ACTION_FILES)) continue
    if (entry.filename && !entry.filename.endsWith(ACTION_FILES[name])) continue
    const pages = Object.keys(entry.workers).filter((w) => w.endsWith('/page') && !w.includes('['))
    const worker = pages.find((w) => !w.startsWith('app/admin')) ?? pages[0] ?? Object.keys(entry.workers)[0]
    const route = '/' + worker.replace(/^app\//, '').replace(/\/?page$/, '').replace(/\([^)]*\)\/?/g, '')
    out[name] = { id, route: route.replace(/\/$/, '') || '/' }
  }
  for (const name of Object.keys(ACTION_FILES) as ActionName[]) {
    if (!out[name]) throw new Error(`action ${name} not found in ${manifestPath}`)
  }
  return out
}

type Result = { ok: true; value: unknown } | { ok: false; error: string }

/** POST a server action the way the Next.js client does and decode the reply. */
async function callAction(
  req: APIRequestContext,
  actions: Record<ActionName, { id: string; route: string }>,
  name: ActionName,
  args: unknown[],
): Promise<Result> {
  const { id, route } = actions[name]
  const res = await req.post(route, {
    headers: {
      'Next-Action': id,
      'Content-Type': 'text/plain;charset=UTF-8',
      Accept: 'text/x-component',
    },
    data: JSON.stringify(args),
    maxRedirects: 0,
  })
  const text = await res.text()
  if (res.status() >= 300) return { ok: false, error: `HTTP ${res.status()}` }
  const line = text.split('\n').find((l) => l.startsWith('1:'))
  if (!line) return { ok: false, error: `no result row: ${text.slice(0, 120)}` }
  const raw = line.slice(2)
  if (raw.startsWith('E')) return { ok: false, error: raw.slice(0, 120) }
  return { ok: true, value: raw === '"$undefined"' ? undefined : JSON.parse(raw) }
}

const valueOf = (r: Result) => (r.ok ? r.value : `ERROR ${r.error}`)

test.describe.serial('server actions check the caller', () => {
  let actions: Record<ActionName, { id: string; route: string }>
  let db: SupabaseClient
  const ids = { owner: '', grantee: '', outsider: '', teacher: '', admin: '' }
  let conversationId = ''
  let channelId = ''
  let messageId = ''
  let staffGroupId = ''
  let openAppId = ''
  let approvedAppId = ''
  const staffBody = `secret-staff-${Date.now()}`
  const colleagues = ['bd562de1-18c2-4b47-91d7-5f0b93fee107', '68709384-b054-4f38-a4ee-81554dad2eb8']
  const body = `secret-dm-${Date.now()}`
  const contexts: Record<string, APIRequestContext> = {}

  test.beforeAll(async () => {
    actions = loadActions()
    db = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.SUPABASE_SERVICE_ROLE_KEY!, {
      auth: { persistSession: false },
    })

    const { data: users, error } = await db
      .schema('admin')
      .from('users')
      .select('id, email')
      .in('email', Object.values(TEST_USERS).map((u) => u.email))
    if (error) throw error
    const byEmail = new Map((users ?? []).map((u) => [u.email as string, u.id as string]))
    ids.owner = byEmail.get(TEST_USERS.parentEnrolled.email)!
    ids.grantee = byEmail.get(TEST_USERS.parentGrantee.email)!
    ids.outsider = byEmail.get(TEST_USERS.parentApply.email)!
    ids.teacher = byEmail.get(TEST_USERS.teacher.email)!
    ids.admin = byEmail.get(TEST_USERS.admin.email)!

    // A private DM between the enrolled parent and the teacher, with one unread message.
    const { data: conv, error: cErr } = await db.schema('messaging').from('conversations').insert({}).select('id').single()
    if (cErr) throw cErr
    conversationId = conv.id
    const { error: pErr } = await db.schema('messaging').from('conversation_participants').insert([
      { conversation_id: conversationId, user_id: ids.owner },
      { conversation_id: conversationId, user_id: ids.teacher },
    ])
    if (pErr) throw pErr
    const { data: msg, error: mErr } = await db
      .schema('messaging')
      .from('messages')
      .insert({ conversation_id: conversationId, sender_id: ids.teacher, body })
      .select('id')
      .single()
    if (mErr) throw mErr
    messageId = msg.id

    const { data: ch, error: chErr } = await db
      .schema('messaging')
      .from('channels')
      .insert({ name: `e2e-auth-${Date.now()}`, is_default: false, created_by: ids.teacher })
      .select('id')
      .single()
    if (chErr) throw chErr
    channelId = ch.id
    await db.schema('messaging').from('channel_members').insert({ channel_id: channelId, user_id: ids.teacher })
    await db.schema('messaging').from('channel_messages').insert({ channel_id: channelId, sender_id: ids.teacher, body })

    // A staff group the teacher is in. The super admin is NOT a member.
    const { data: group, error: gErr } = await db
      .schema('messaging')
      .from('conversations')
      .insert({ kind: 'staff_group', name: 'E2E staff group', owner_id: ids.teacher })
      .select('id')
      .single()
    if (gErr) throw gErr
    staffGroupId = group.id
    const { error: gpErr } = await db
      .schema('messaging')
      .from('conversation_participants')
      .insert([ids.teacher, ...colleagues].map((user_id) => ({ conversation_id: staffGroupId, user_id })))
    if (gpErr) throw gpErr
    const { error: gmErr } = await db
      .schema('messaging')
      .from('messages')
      .insert({ conversation_id: staffGroupId, sender_id: colleagues[0], body: staffBody })
    if (gmErr) throw gmErr

    // One application still in review and one approved and enrolled. They belong to the
    // teacher account so the parent accounts' dashboards and redirects don't change.
    const application = { user_id: ids.teacher, program: 'school_year_26_27', child_legal_name: 'E2E Tuition Child', child_grade: 'K' }
    const { data: apps, error: aErr } = await db
      .schema('parent_app')
      .from('applications')
      .insert([
        { ...application, status: 'in_review', approved: false },
        { ...application, status: 'enrolled', approved: true },
      ])
      .select('id, approved')
    if (aErr) throw aErr
    openAppId = apps.find((a) => !a.approved)!.id
    approvedAppId = apps.find((a) => a.approved)!.id

    const mk = (storage?: string) =>
      pwRequest.newContext({ baseURL: BASE_URL, storageState: storage ? path.join(AUTH_DIR, storage) : undefined })
    contexts.anon = await mk()
    contexts.outsider = await mk('parent-apply.json')
    contexts.owner = await mk('parent-enrolled.json')
    contexts.grantee = await mk('parent-grantee.json')
    contexts.teacher = await mk('teacher.json')
    contexts.admin = await mk('admin.json')
  })

  test.afterAll(async () => {
    for (const c of Object.values(contexts)) await c.dispose()
    for (const id of [openAppId, approvedAppId]) {
      if (id) await db.schema('parent_app').from('applications').delete().eq('id', id)
    }
    if (channelId) await db.schema('messaging').from('channels').delete().eq('id', channelId)
    if (staffGroupId) await db.schema('messaging').from('conversations').delete().eq('id', staffGroupId)
    if (conversationId) await db.schema('messaging').from('conversations').delete().eq('id', conversationId)
  })

  test.describe('timeclock kiosk', () => {
    // A throwaway code and sessions for the teacher account, dated 2020 so nothing else sees them.
    const code = String(10000 + (Date.now() % 90000))
    const wrongCode = code === '99999' ? '10000' : String(Number(code) + 1)
    let closedId = ''
    let openId = ''

    const session = async (id: string) => {
      const { data, error } = await db.schema('teachers').from('clock_sessions').select('clock_out_at').eq('id', id).maybeSingle()
      if (error) throw error
      return data as { clock_out_at: string | null } | null
    }

    test.beforeAll(async () => {
      const { error } = await db.schema('admin').from('users').update({ employee_code: code }).eq('id', ids.teacher)
      if (error) throw error
      const { data, error: sErr } = await db
        .schema('teachers')
        .from('clock_sessions')
        .insert([
          // 6:30 PM Central on Jan 1 is already Jan 2 in UTC.
          { teacher_id: ids.teacher, clock_in_at: '2020-01-02T00:30:00Z', clock_out_at: '2020-01-02T01:30:00Z' },
          { teacher_id: ids.teacher, clock_in_at: '2020-01-03T15:00:00Z', clock_out_at: null },
        ])
        .select('id, clock_out_at')
      if (sErr) throw sErr
      closedId = data.find((s) => s.clock_out_at)!.id
      openId = data.find((s) => !s.clock_out_at)!.id
    })

    test.afterAll(async () => {
      await db.schema('admin').from('users').update({ employee_code: null }).eq('id', ids.teacher)
      await db.schema('teachers').from('clock_sessions').delete().in('id', [closedId, openId].filter(Boolean))
    })

    test('a teacher id is not enough without the code', async () => {
      const call = (n: ActionName, a: unknown[]) => callAction(contexts.anon, actions, n, a).then(valueOf)
      expect(await call('getTeacherSessionsByUserId', [ids.teacher, wrongCode])).toEqual({})
      expect(await call('clockOutByUserId', [openId, ids.teacher, 'E2E', wrongCode])).toBeNull()
      expect((await session(openId))?.clock_out_at).toBeNull()
      expect(await call('deleteSessionByUserId', [closedId, ids.teacher, wrongCode])).toBe(false)
      expect(await session(closedId)).not.toBeNull()
    })

    test('with the code: Central days, one clock-out per session, delete', async () => {
      const call = (n: ActionName, a: unknown[]) => callAction(contexts.anon, actions, n, a).then(valueOf)
      const days = (await call('getTeacherSessionsByUserId', [ids.teacher, code])) as Record<string, { id: string }[]>
      expect(days['2020-01-01']?.map((s) => s.id)).toEqual([closedId])

      const onDay = async (date: string) => JSON.stringify(await callAction(contexts.admin, actions, 'getClockSessionsForDate', [date]).then(valueOf))
      expect(await onDay('2020-01-01')).toContain(closedId)
      expect(await onDay('2020-01-02')).not.toContain(closedId)

      const first = await call('clockOutByUserId', [openId, ids.teacher, 'E2E', code])
      const second = await call('clockOutByUserId', [openId, ids.teacher, 'E2E', code])
      expect(new Date(second as string).getTime()).toBe(new Date(first as string).getTime())

      expect(await call('deleteSessionByUserId', [closedId, ids.teacher, code])).toBe(true)
      expect(await session(closedId)).toBeNull()
    })

    test('staff hours by date are for super admins only', async () => {
      const hours = (who: string) => callAction(contexts[who], actions, 'getClockSessionsForDate', ['2020-01-03']).then(valueOf)
      // Only admin pages use this action, so a signed-out visitor is redirected before it runs.
      expect(JSON.stringify(await hours('anon'))).not.toContain(openId)
      for (const who of ['outsider', 'teacher']) expect(await hours(who), who).toEqual([])
      expect(JSON.stringify(await hours('admin'))).toContain(openId)
    })
  })

  for (const who of ['anon', 'outsider'] as const) {
    test(`${who}: gets nothing from other people's messages`, async () => {
      const c = contexts[who]
      const call = (n: ActionName, a: unknown[]) => callAction(c, actions, n, a).then(valueOf)

      expect(await call('getConversations', [ids.owner])).toEqual([])
      expect(await call('getMessages', [conversationId])).toEqual([])
      expect(await call('getConversationParticipants', [conversationId])).toEqual([])
      expect(await call('getChannels', [ids.owner])).toEqual([])
      expect(await call('getChannelMessages', [channelId, ids.owner])).toEqual([])
      expect(await call('createConversation', [ids.teacher, ids.owner])).toBeNull()
      expect(await call('joinChannel', [channelId, ids.owner])).toBe(false)
      expect(await call('createChannel', ['hijack', null, ids.teacher])).toBeNull()
      expect(await call('markMessagesRead', [conversationId, ids.owner])).toBeUndefined()

      const dashboard = await callAction(c, actions, 'getDashboardSnapshot', [])
      expect(dashboard.ok).toBe(false)

      // Nothing was written on anyone's behalf.
      const { data: m } = await db.schema('messaging').from('messages').select('read_at').eq('id', messageId).single()
      expect(m?.read_at).toBeNull()
      const { data: members } = await db
        .schema('messaging')
        .from('channel_members')
        .select('user_id')
        .eq('channel_id', channelId)
      expect((members ?? []).map((r) => r.user_id)).toEqual([ids.teacher])
    })
  }

  test('anon: directory lookups need a session', async () => {
    const call = (n: ActionName, a: unknown[]) => callAction(contexts.anon, actions, n, a).then(valueOf)
    expect(await call('getTeachersAndAdmins', [])).toEqual([])
    expect(await call('searchUsers', ['E2E', ids.owner])).toEqual([])
    expect(await call('getChannelMembers', [channelId])).toEqual([])
    expect(await call('getSenderProfile', [ids.teacher])).toBeNull()
  })

  test('owner, grantee, teacher and admin still get their data', async () => {
    const call = (who: string, n: ActionName, a: unknown[]) => callAction(contexts[who], actions, n, a).then(valueOf)
    const convIds = (v: unknown) => (Array.isArray(v) ? v.map((c: { id: string }) => c.id) : v)
    const bodies = (v: unknown) => (Array.isArray(v) ? v.map((m: { body: string }) => m.body) : v)

    // Parent who is in the thread.
    expect(convIds(await call('owner', 'getConversations', [ids.owner]))).toContain(conversationId)
    expect(bodies(await call('owner', 'getMessages', [conversationId]))).toContain(body)
    expect(await call('owner', 'getConversationParticipants', [conversationId])).toHaveLength(2)
    expect(await call('owner', 'getTeachersAndAdmins', [])).not.toEqual([])

    // Linked account: sees the main account's threads.
    expect(convIds(await call('grantee', 'getConversations', [ids.owner]))).toContain(conversationId)
    expect(bodies(await call('grantee', 'getMessages', [conversationId]))).toContain(body)

    // Teacher in the thread, and a member of the channel.
    expect(convIds(await call('teacher', 'getConversations', [ids.teacher]))).toContain(conversationId)
    expect(bodies(await call('teacher', 'getChannelMessages', [channelId, ids.teacher]))).toContain(body)

    // Super admin: dashboard and "view as parent".
    const dashboard = await callAction(contexts.admin, actions, 'getDashboardSnapshot', [])
    expect(dashboard.ok && typeof dashboard.value === 'object').toBe(true)
    expect(convIds(await call('admin', 'getConversations', [ids.owner]))).toContain(conversationId)

    // The owner marking their own thread read still works.
    await call('owner', 'markMessagesRead', [conversationId, ids.owner])
    const { data: m } = await db.schema('messaging').from('messages').select('read_at').eq('id', messageId).single()
    expect(m?.read_at).not.toBeNull()
  })

  // Staff chats: members only. The super admin and the parents' linked account get nothing.
  for (const who of ['anon', 'outsider', 'owner', 'grantee', 'admin'] as const) {
    test(`${who}: cannot see or join a staff chat`, async () => {
      const call = (n: ActionName, a: unknown[]) => callAction(contexts[who], actions, n, a).then(valueOf)
      expect(await call('getMessages', [staffGroupId])).toEqual([])
      expect(await call('getConversationParticipants', [staffGroupId])).toEqual([])
      expect(await call('sendMessage', [staffGroupId, 'let me in'])).toBeNull()
      // "View as" the teacher never lists their staff chats.
      expect(JSON.stringify(await call('getConversations', [ids.teacher]))).not.toContain(staffGroupId)
      const { count } = await db
        .schema('messaging')
        .from('messages')
        .select('id', { count: 'exact', head: true })
        .eq('conversation_id', staffGroupId)
      expect(count).toBe(1)
    })
  }

  test('teacher: reads, answers and marks a staff chat read', async () => {
    const call = (n: ActionName, a: unknown[]) => callAction(contexts.teacher, actions, n, a).then(valueOf)
    type Conv = { id: string; displayName: string; unreadCount: number; kind: string }
    const mine = async () => ((await call('getConversations', [ids.teacher])) as Conv[]).find((c) => c.id === staffGroupId)
    expect(await mine()).toMatchObject({ displayName: 'E2E staff group', unreadCount: 1, kind: 'staff_group' })
    expect(JSON.stringify(await call('getMessages', [staffGroupId]))).toContain(staffBody)
    await call('markMessagesRead', [staffGroupId, ids.teacher])
    expect((await mine())?.unreadCount).toBe(0)
    expect(await call('sendMessage', [staffGroupId, 'on it'])).toMatchObject({ body: 'on it' })
    // Sharing a group must not make it "the" conversation with that colleague.
    const direct = await call('createConversation', [ids.teacher, colleagues[0]])
    expect(typeof direct).toBe('string')
    expect(direct).not.toBe(staffGroupId)
    await db.schema('messaging').from('conversations').delete().eq('id', direct as string)
  })

  test('moderation: super admins only, and never staff chats', async () => {
    for (const who of ['outsider', 'owner', 'teacher'] as const) {
      expect(await callAction(contexts[who], actions, 'getAllConversations', []).then(valueOf)).toEqual([])
      expect(await callAction(contexts[who], actions, 'getConversationMessages', [conversationId]).then(valueOf)).toEqual([])
    }
    const all = JSON.stringify(await callAction(contexts.admin, actions, 'getAllConversations', []).then(valueOf))
    expect(all).toContain(conversationId)
    expect(all).not.toContain(staffGroupId)
    expect(await callAction(contexts.admin, actions, 'getConversationMessages', [staffGroupId]).then(valueOf)).toEqual([])
    expect(await callAction(contexts.admin, actions, 'getConversationMessages', [conversationId]).then(valueOf)).not.toEqual([])
  })

  // Tuition is priced from the application's rate flag, grade and program.
  const readApp = async (id: string, columns: string) => {
    const { data, error } = await db.schema('parent_app').from('applications').select(columns).eq('id', id).single()
    if (error) throw error
    return data
  }

  test('application edits: only the fields on the form are saved', async () => {
    const locked =
      'use_updated_tuition_pricing, use_updated_homeschool_pricing, status, approved, registration_fee_paid, admin_tags, student_id'
    const before = await readApp(openAppId, locked)
    expect(before).toMatchObject({ use_updated_tuition_pricing: true })
    const res = await callAction(contexts.teacher, actions, 'updateApplication', [
      openAppId,
      {
        preferred_name: 'Robin',
        child_grade: '2nd',
        use_updated_tuition_pricing: false,
        use_updated_homeschool_pricing: true,
        status: 'enrolled',
        approved: true,
        registration_fee_paid: true,
        admin_tags: ['hijacked'],
      },
    ]).then(valueOf)
    expect(res).toMatchObject({ data: { preferred_name: 'Robin', child_grade: '2nd' } })
    expect(await readApp(openAppId, locked)).toEqual(before)
  })

  for (const name of ['updateApplication', 'saveApplicationStep1', 'saveQuickApplyStep1'] as const) {
    test(`application edits: ${name} cannot change an approved application`, async () => {
      const columns = 'child_grade, program, status, approved, child_legal_name, use_updated_tuition_pricing'
      const before = await readApp(approvedAppId, columns)
      const args =
        name === 'updateApplication'
          ? [approvedAppId, { child_grade: '2nd', program: 'summer_26' }]
          : [{ applicationId: approvedAppId, childGrade: '2nd', program: 'summer_26', childLegalName: 'Changed' }]
      const res = await callAction(contexts.teacher, actions, name, args).then(valueOf)
      expect(await readApp(approvedAppId, columns)).toEqual(before)
      expect(res).toEqual({ error: expect.stringContaining('can no longer be edited') })
    })
  }

  test('application edits: step 1 still saves an application in progress', async () => {
    for (const [name, childGrade] of [['saveApplicationStep1', '3rd'], ['saveQuickApplyStep1', '4th']] as const) {
      await callAction(contexts.teacher, actions, name, [
        { applicationId: openAppId, childGrade, program: 'school_year_26_27', childLegalName: 'E2E Tuition Child' },
      ])
      expect(await readApp(openAppId, 'child_grade, status')).toEqual({ child_grade: childGrade, status: 'in_progress' })
    }
  })

  test('enrollment signatures: replaced forms cannot be signed, and earlier signatures stay', async () => {
    const studentId = E2E_STUDENT_IDS.parentEnrolled
    const table = () => db.schema('parent_app').from('enrollment_signatures')
    const rows = async () => {
      const { data, error } = await table().select('*').eq('student_id', studentId).order('id')
      if (error) throw error
      return data
    }
    const sign = (contractId: unknown, sectionId: unknown) =>
      callAction(contexts.owner, actions, 'saveEnrollmentSignature', [
        { studentId, contractId, sectionId, printedName: 'E2E Changed', signature: 'E2E Changed' },
      ]).then(valueOf)

    const existing = new Set((await rows()).map((r) => r.id))
    try {
      // One section of the original agreement, signed before it was replaced.
      const { error } = await table().insert({
        parent_id: ids.owner,
        student_id: studentId,
        contract_id: 2,
        section_id: 1,
        printed_name: 'E2E Original',
        signature: 'E2E Original',
        signed_at: '2026-01-05T12:00:00Z',
      })
      if (error) throw error
      const before = await rows()

      const retired = { error: expect.stringContaining('has been updated') }
      for (const section of [1, 2, 3, 4]) expect(await sign(2, section), `2-${section}`).toEqual(retired)
      expect(await sign(3, 2)).toEqual(retired)
      // The database would read "2" as 2, so text IDs are refused too.
      for (const [contract, section] of [['2', 2], [3, '2'], [2.5, 1]]) {
        expect(await sign(contract, section), `${contract}-${section}`).toEqual({ error: 'Invalid form section' })
      }
      expect(await rows()).toEqual(before)

      expect(await sign(9, 1)).toMatchObject({ data: { contract_id: 9, section_id: 1, printed_name: 'E2E Changed' } })
    } finally {
      const added = (await rows()).map((r) => r.id).filter((id) => !existing.has(id))
      if (added.length) await table().delete().in('id', added)
    }
  })
})
