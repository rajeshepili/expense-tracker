/**
 * Cheap first-run hint without loading SQLite WASM.
 * OPFS file missing ⇒ show onboarding immediately; file present ⇒ confirm via DB.
 */
export const DATABASE_FILE = 'expense-tracker.sqlite3'

function hasOpfs() {
  return (
    typeof navigator !== 'undefined' &&
    'storage' in navigator &&
    typeof navigator.storage.getDirectory === 'function'
  )
}

/**
 * `'onboarding'` — no DB file yet (typical LH / first open); safe to paint wizard.
 * `'confirm'` — DB file exists or OPFS unavailable; wait for bootstrapApp.
 */
export async function peekLikelyNeedsOnboarding(): Promise<
  'onboarding' | 'confirm'
> {
  if (typeof window === 'undefined' || !hasOpfs()) return 'confirm'
  try {
    const root = await navigator.storage.getDirectory()
    await root.getFileHandle(DATABASE_FILE, { create: false })
    return 'confirm'
  } catch (err) {
    if (err instanceof DOMException && err.name === 'NotFoundError') {
      return 'onboarding'
    }
    return 'confirm'
  }
}
