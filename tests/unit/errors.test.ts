import { describe, expect, it, vi } from 'vitest'
import {
  ValidationError,
  getErrorMessage,
  makeMutationErrorHandler,
} from '#/lib/errors'

describe('getErrorMessage', () => {
  it('prefers AppError / Error messages and falls back otherwise', () => {
    expect(getErrorMessage(new ValidationError('Bad amount'), 'fallback')).toBe(
      'Bad amount',
    )
    expect(getErrorMessage(new Error('plain'), 'fallback')).toBe('plain')
    expect(getErrorMessage('string reject', 'fallback')).toBe('fallback')
    expect(getErrorMessage(null, 'fallback')).toBe('fallback')
  })
})

describe('makeMutationErrorHandler', () => {
  it('sets error from unknown rejects and optional reopen', () => {
    const setError = vi.fn()
    const reopen = vi.fn()
    const handler = makeMutationErrorHandler(setError, 'Could not save', {
      reopenDialog: reopen,
    })

    handler(new ValidationError('Enter a name'))
    expect(setError).toHaveBeenCalledWith('Enter a name')
    expect(reopen).toHaveBeenCalledOnce()

    handler('not-an-error')
    expect(setError).toHaveBeenLastCalledWith('Could not save')
  })
})
