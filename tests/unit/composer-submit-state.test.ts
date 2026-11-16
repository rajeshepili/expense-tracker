import { describe, expect, it } from 'vitest'
import { composerSubmitState } from '#/lib/form/composer-submit-state'
import { fieldErrorText } from '#/lib/form/field-error-text'
import {
  emptyForm,
  formFromRow,
  toCategoryVars,
} from '#/features/categories/category-form'
import { toAccountVars, emptyForm as emptyAccountForm } from '#/features/categories/account-form'
import { toRecurringVars, emptyRecurringForm } from '#/lib/recurring-form'
import { ValidationError } from '#/lib/errors'

describe('composerSubmitState', () => {
  it('disables Save when not dirty', () => {
    const state = composerSubmitState({
      isDirty: false,
      canSubmit: true,
      isSubmitting: false,
    })
    expect(state.submitDisabled).toBe(true)
    expect(state.submitTitle).toBe('No changes')
  })

  it('disables Save while submitting or mutation pending', () => {
    expect(
      composerSubmitState({
        isDirty: true,
        canSubmit: true,
        isSubmitting: true,
      }).pending,
    ).toBe(true)
    expect(
      composerSubmitState({
        isDirty: true,
        canSubmit: true,
        isSubmitting: false,
        mutationPending: true,
      }).pending,
    ).toBe(true)
  })

  it('allows Save when dirty and valid', () => {
    const state = composerSubmitState({
      isDirty: true,
      canSubmit: true,
      isSubmitting: false,
    })
    expect(state.submitDisabled).toBe(false)
    expect(state.submitTitle).toBeUndefined()
  })
})

describe('fieldErrorText', () => {
  it('joins unique string and message errors', () => {
    expect(fieldErrorText(['Required', { message: 'Required' }, 'Too short'])).toBe(
      'Required, Too short',
    )
  })
})

describe('domain toVars', () => {
  it('rejects empty category names', () => {
    expect(() => toCategoryVars(emptyForm(), null)).toThrow(ValidationError)
  })

  it('builds category vars from a row', () => {
    const vars = toCategoryVars(
      formFromRow({
        id: 'c1',
        name: 'Food',
        type: 'expense',
        transactionCount: 0,
        recurringCount: 0,
      }),
      'c1',
    )
    expect(vars).toEqual({
      editingId: 'c1',
      name: 'Food',
      type: 'expense',
    })
  })

  it('parses account starting balance', () => {
    const vars = toAccountVars(
      { ...emptyAccountForm(), name: 'Cash', startingBalance: '12.5' },
      null,
    )
    expect(vars.startingBalance).toBe(12.5)
  })

  it('requires recurring category', () => {
    expect(() =>
      toRecurringVars(
        { ...emptyRecurringForm(), name: 'Rent', amount: '10' },
        null,
      ),
    ).toThrow(ValidationError)
  })
})
