import 'react-native-url-polyfill/auto'
import * as SecureStore from 'expo-secure-store'
import * as Sentry from '@sentry/react-native'
import { createClient, processLock } from '@supabase/supabase-js'
import { AppState, Platform } from 'react-native'

// SecureStore has a ~2KB value limit. Supabase session tokens exceed that,
// so we chunk large values across multiple keys.
const CHUNK_SIZE = 1800

// Let the session be read while the phone is locked (after the first unlock
// since boot). With the default WHEN_UNLOCKED, any background wake-up (push,
// refresh timer) throws on read, which used to sign people out.
const STORE_OPTIONS: SecureStore.SecureStoreOptions = {
  keychainAccessible: SecureStore.AFTER_FIRST_UNLOCK,
}

// One-time flag: existing iOS keychain items keep their old accessibility on
// update, so the session is re-written once with the new setting.
const KEYCHAIN_MIGRATION_FLAG = 'sb_keychain_afu_v1'

// Serialize every storage call so a read never sees a half-written chunked
// session and two writes never interleave chunks.
let queue: Promise<unknown> = Promise.resolve()
function serialized<T>(fn: () => Promise<T>): Promise<T> {
  const run = queue.then(fn, fn)
  queue = run.catch(() => {})
  return run
}

function isDecryptFailure(error: unknown): boolean {
  const message = error instanceof Error ? error.message : String(error)
  // expo-secure-store's Android DecryptException: the keystore key is gone
  // (app update / backup restore), so the value can never be read again.
  return message.includes('Could not decrypt')
}

function isJson(value: string): boolean {
  try {
    JSON.parse(value)
    return true
  } catch {
    return false
  }
}

async function readRaw(key: string): Promise<string | null> {
  const chunkCount = await SecureStore.getItemAsync(`${key}.chunks`, STORE_OPTIONS)
  if (!chunkCount) {
    return SecureStore.getItemAsync(key, STORE_OPTIONS)
  }
  const count = parseInt(chunkCount, 10)
  const parts: string[] = []
  for (let i = 0; i < count; i++) {
    const chunk = await SecureStore.getItemAsync(`${key}.chunk_${i}`, STORE_OPTIONS)
    if (chunk === null) return null
    parts.push(chunk)
  }
  return parts.join('')
}

async function writeRaw(key: string, value: string): Promise<void> {
  if (value.length <= CHUNK_SIZE) {
    await SecureStore.setItemAsync(key, value, STORE_OPTIONS)
    // A leftover chunk count would shadow the value we just wrote.
    await SecureStore.deleteItemAsync(`${key}.chunks`, STORE_OPTIONS).catch(() => {})
    return
  }
  const chunks: string[] = []
  for (let i = 0; i < value.length; i += CHUNK_SIZE) {
    chunks.push(value.slice(i, i + CHUNK_SIZE))
  }
  // Chunks first, count last, so the count never points at missing chunks.
  for (let i = 0; i < chunks.length; i++) {
    await SecureStore.setItemAsync(`${key}.chunk_${i}`, chunks[i], STORE_OPTIONS)
  }
  await SecureStore.setItemAsync(`${key}.chunks`, String(chunks.length), STORE_OPTIONS)
}

// Best-effort: try every delete even after one fails, then report what failed.
// Deleting a missing key never throws, so any error here is a real failure.
async function deleteRaw(key: string): Promise<void> {
  const markerKey = `${key}.chunks`
  const failures: { key: string; error: unknown }[] = []
  const tryDelete = async (k: string) => {
    try {
      await SecureStore.deleteItemAsync(k, STORE_OPTIONS)
    } catch (error) {
      failures.push({ key: k, error })
    }
  }

  let chunkCount: string | null = null
  try {
    chunkCount = await SecureStore.getItemAsync(markerKey, STORE_OPTIONS)
  } catch (error) {
    // Can't tell which chunks exist; once the marker is gone they're unreadable.
    failures.push({ key: `${markerKey} (read)`, error })
  }
  await tryDelete(key)
  await tryDelete(markerKey)
  const count = chunkCount ? parseInt(chunkCount, 10) : 0
  for (let i = 0; i < count; i++) {
    await tryDelete(`${key}.chunk_${i}`)
  }

  if (failures.length === 0) return
  const failedKeys = failures.map((f) => f.key)
  console.warn('[secure-store] removeItem failed for:', failedKeys, failures[0].error)
  Sentry.captureException(failures[0].error, {
    tags: { area: 'secure-store', reason: 'delete' },
    extra: { failedKeys },
  })
  // If the value or its chunk marker survived, the session can still be read
  // back, so don't report success. Orphaned chunks without a marker are unreadable.
  if (failures.some((f) => f.key === key || f.key === markerKey)) {
    throw new Error(`SecureStore could not remove ${failedKeys.join(', ')}`)
  }
}

async function migrateKeychainAccessibility(key: string, value: string): Promise<void> {
  // Only migrate in the foreground, where the keychain is surely unlocked.
  if (Platform.OS !== 'ios' || AppState.currentState !== 'active') return
  try {
    const done = await SecureStore.getItemAsync(KEYCHAIN_MIGRATION_FLAG, STORE_OPTIONS)
    if (done) return
    // SecItemUpdate keeps the old accessibility, so delete and re-add.
    await deleteRaw(key)
    await writeRaw(key, value)
    await SecureStore.setItemAsync(KEYCHAIN_MIGRATION_FLAG, '1', STORE_OPTIONS)
  } catch (error) {
    Sentry.captureException(error, { tags: { area: 'secure-store', reason: 'migration' } })
    // Make sure the session is still stored even if the migration failed midway.
    await writeRaw(key, value).catch(() => {})
  }
}

const LargeSecureStore = {
  getItem(key: string): Promise<string | null> {
    return serialized(async () => {
      try {
        const value = await readRaw(key)
        if (value === null) return null
        if (!isJson(value)) {
          // Never hand auth-js a corrupt value: it treats that as "delete
          // the session". Returning null leaves storage alone.
          Sentry.captureMessage('Stored session is not valid JSON', {
            level: 'warning',
            tags: { area: 'secure-store', reason: 'corrupt' },
          })
          return null
        }
        await migrateKeychainAccessibility(key, value)
        return value
      } catch (error) {
        if (isDecryptFailure(error)) {
          // The value can never be decrypted again: clear it so the app
          // shows the sign-in screen instead of hanging on the splash.
          console.error('[secure-store] decrypt failed, clearing session:', error)
          Sentry.captureException(error, { tags: { area: 'secure-store', reason: 'decrypt' } })
          await deleteRaw(key).catch(() => {})
          return null
        }
        // Transient (e.g. iOS keychain locked): keep the session for the next read.
        console.warn('[secure-store] getItem failed, keeping session:', error)
        Sentry.captureException(error, { tags: { area: 'secure-store', reason: 'transient' } })
        return null
      }
    })
  },

  setItem(key: string, value: string): Promise<void> {
    return serialized(() => writeRaw(key, value))
  },

  removeItem(key: string): Promise<void> {
    return serialized(() => deleteRaw(key))
  },
}

const WebStorage = {
  async getItem(key: string): Promise<string | null> {
    if (typeof localStorage === 'undefined') return null
    return localStorage.getItem(key)
  },
  async setItem(key: string, value: string): Promise<void> {
    if (typeof localStorage === 'undefined') return
    localStorage.setItem(key, value)
  },
  async removeItem(key: string): Promise<void> {
    if (typeof localStorage === 'undefined') return
    localStorage.removeItem(key)
  },
}

const supabaseUrl = process.env.EXPO_PUBLIC_SUPABASE_URL!
const supabaseAnonKey = process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY!

export const supabase = createClient(supabaseUrl, supabaseAnonKey, {
  auth: {
    storage: Platform.OS === 'web' ? WebStorage : LargeSecureStore,
    autoRefreshToken: true,
    persistSession: true,
    detectSessionInUrl: false,
    lock: processLock,
  },
})

// Only refresh tokens while the app is in the foreground (Supabase's
// recommended React Native setup). Background refreshes could hit a locked
// keychain or get suspended mid-write and lose the rotated refresh token.
if (Platform.OS !== 'web') {
  AppState.addEventListener('change', (state) => {
    if (state === 'active') {
      supabase.auth.startAutoRefresh()
    } else {
      supabase.auth.stopAutoRefresh()
    }
  })
}
