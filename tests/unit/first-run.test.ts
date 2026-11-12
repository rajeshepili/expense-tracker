import { afterEach, describe, expect, it, vi } from 'vitest'
import {
  DATABASE_FILE,
  peekLikelyNeedsOnboarding,
} from '#/db/first-run'

afterEach(() => {
  vi.unstubAllGlobals()
})

describe('peekLikelyNeedsOnboarding', () => {
  it('returns onboarding when the OPFS DB file is missing', async () => {
    const getFileHandle = vi.fn(async () => {
      throw new DOMException('missing', 'NotFoundError')
    })
    vi.stubGlobal('navigator', {
      storage: {
        getDirectory: async () => ({ getFileHandle }),
      },
    })
    await expect(peekLikelyNeedsOnboarding()).resolves.toBe('onboarding')
    expect(getFileHandle).toHaveBeenCalledWith(DATABASE_FILE, {
      create: false,
    })
  })

  it('returns confirm when the OPFS DB file exists', async () => {
    const getFileHandle = vi.fn(async () => ({ kind: 'file' }))
    vi.stubGlobal('navigator', {
      storage: {
        getDirectory: async () => ({ getFileHandle }),
      },
    })
    await expect(peekLikelyNeedsOnboarding()).resolves.toBe('confirm')
  })

  it('returns confirm when OPFS is unavailable', async () => {
    vi.stubGlobal('navigator', { storage: {} })
    await expect(peekLikelyNeedsOnboarding()).resolves.toBe('confirm')
  })
})
