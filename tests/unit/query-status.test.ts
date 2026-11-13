import { describe, expect, it, vi } from 'vitest'
import { combineQueryStatus } from '#/lib/query/status'

function slice(partial: {
  isPending?: boolean
  isError?: boolean
  error?: unknown
}) {
  return {
    isPending: partial.isPending ?? false,
    isError: partial.isError ?? false,
    error: partial.error ?? null,
    refetch: vi.fn(),
  }
}

describe('combineQueryStatus', () => {
  it('aggregates isPending and first error message', () => {
    const a = slice({ isPending: true })
    const b = slice({ isError: true, error: new Error('boom') })
    const status = combineQueryStatus([a, b])

    expect(status.isLoading).toBe(true)
    expect(status.isError).toBe(true)
    expect(status.errorMessage).toBe('boom')
  })

  it('retries all configured queries', () => {
    const a = slice({})
    const b = slice({})
    const extra = slice({})
    const { retry } = combineQueryStatus([a, b], { retryQueries: [a, b, extra] })
    retry()
    expect(a.refetch).toHaveBeenCalledOnce()
    expect(b.refetch).toHaveBeenCalledOnce()
    expect(extra.refetch).toHaveBeenCalledOnce()
  })
})
