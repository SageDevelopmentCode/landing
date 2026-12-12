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
import { TEST_USERS } from './helpers/constants'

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
    if (channelId) await db.schema('messaging').from('channels').delete().eq('id', channelId)
    if (conversationId) await db.schema('messaging').from('conversations').delete().eq('id', conversationId)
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
})
