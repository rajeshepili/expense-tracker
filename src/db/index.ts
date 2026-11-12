import type { SqliteRemoteDatabase } from 'drizzle-orm/sqlite-proxy'
import type { SQLocalDrizzle } from 'sqlocal/drizzle'
import { DATABASE_FILE } from './first-run'
import type * as schema from './schema'

type AppDb = SqliteRemoteDatabase<typeof schema>

const DATABASE_PATH = DATABASE_FILE

let db: AppDb | null = null
let client: SQLocalDrizzle | null = null
let ready: Promise<AppDb> | null = null

function reset() {
  db = null
  client = null
  ready = null
}

async function openDatabase() {
  if (typeof window === 'undefined') {
    throw new Error('Local database is only available in the browser')
  }
  if (db && client) return db

  // Schema + migrations stay off the first-run JS parse path (onboarding LCP).
  const [
    { SQLocalDrizzle },
    { drizzle },
    { migrateSchema },
    schemaMod,
  ] = await Promise.all([
    import('sqlocal/drizzle'),
    import('drizzle-orm/sqlite-proxy'),
    import('./migrate'),
    import('./schema'),
  ])

  const next = new SQLocalDrizzle({ databasePath: DATABASE_PATH })
  // SELECT 1 forces WASM/worker bring-up — keep on the critical path.
  await next.sql`SELECT 1`
  await next.sql`PRAGMA journal_mode = WAL`
  await next.sql`PRAGMA foreign_keys = ON`
  await next.sql`PRAGMA synchronous = NORMAL`
  await next.sql`PRAGMA wal_autocheckpoint = 1000`
  await next.sql`PRAGMA journal_size_limit = 8388608`
  await migrateSchema(next)

  client = next
  db = drizzle(next.driver, next.batchDriver, { schema: schemaMod })

  // Checkpoint + OPFS backup sweep are maintenance — don't block first paint.
  queueMicrotask(() => {
    void (async () => {
      try {
        await next.sql`PRAGMA wal_checkpoint(TRUNCATE)`
      } catch {
        // ignore closed/unavailable during teardown
      }
      try {
        const { cleanupOrphanedOpfsBackups } = await import(
          '#/lib/storage-usage'
        )
        await cleanupOrphanedOpfsBackups(DATABASE_PATH)
      } catch {
        // non-fatal
      }
    })()
  })

  return db
}

export async function checkpointWal() {
  try {
    const c = await requireClient()
    await c.sql`PRAGMA wal_checkpoint(TRUNCATE)`
  } catch {
    // ignore closed/unavailable DB during teardown
  }
}

let checkpointTimer: ReturnType<typeof setTimeout> | null = null

/** Debounce WAL checkpoints across a burst of writes (default 30s). */
export function scheduleCheckpointWal(delayMs = 30_000) {
  if (typeof window === 'undefined') return
  if (checkpointTimer) clearTimeout(checkpointTimer)
  checkpointTimer = setTimeout(() => {
    checkpointTimer = null
    void checkpointWal()
  }, delayMs)
}

export function clearScheduledCheckpointWal() {
  if (checkpointTimer) {
    clearTimeout(checkpointTimer)
    checkpointTimer = null
  }
}

export function warmDatabase() {
  if (typeof window === 'undefined') return
  if (!ready) {
    ready = openDatabase().catch((error) => {
      reset()
      throw error
    })
  }
}

export async function getDb() {
  warmDatabase()
  return ready!
}

export async function ensureDatabase() {
  await getDb()
}

async function requireClient() {
  await ensureDatabase()
  if (!client) throw new Error('Local database client is not ready')
  return client
}

export async function requireClientForMerge() {
  return requireClient()
}

export async function exportDatabaseFile() {
  return (await requireClient()).getDatabaseFile()
}

export async function importDatabaseFile(file: File) {
  await (await requireClient()).overwriteDatabaseFile(file)
  reset()
}

// Do not auto-warm here — AppGate peeks OPFS first, then warms so first-run
// onboarding can paint before SELECT 1 creates the DB file. getDb() still warms.
