import { describe, expect, it } from 'vitest'
import { ValidationError } from '#/lib/errors'
import {
  emptyRecurringForm,
  validateRecurringForm,
} from '#/lib/recurring-form'

describe('validateRecurringForm', () => {
  it('returns trimmed name and amount when valid', () => {
    const form = {
      ...emptyRecurringForm(),
      name: '  Rent  ',
      amount: '1200',
      categoryId: 'cat-1',
    }
    expect(validateRecurringForm(form)).toEqual({
      name: 'Rent',
      amount: 1200,
      categoryId: 'cat-1',
    })
  })

  it('rejects missing name, bad amount, or missing category', () => {
    expect(() =>
      validateRecurringForm({ ...emptyRecurringForm(), amount: '10' }),
    ).toThrow(ValidationError)

    expect(() =>
      validateRecurringForm({
        ...emptyRecurringForm(),
        name: 'Bill',
        amount: '-1',
        categoryId: 'cat',
      }),
    ).toThrow(ValidationError)

    expect(() =>
      validateRecurringForm({
        ...emptyRecurringForm(),
        name: 'Bill',
        amount: '10',
        categoryId: '',
      }),
    ).toThrow(ValidationError)
  })
})
