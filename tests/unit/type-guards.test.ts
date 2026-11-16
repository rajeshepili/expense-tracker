import { describe, expect, it } from 'vitest'
import {
  isCategoryType,
  isRecurrenceCadence,
  isTransactionType,
} from '#/lib/types'

describe('domain type guards', () => {
  it('narrows transaction types', () => {
    expect(isTransactionType('expense')).toBe(true)
    expect(isTransactionType('income')).toBe(true)
    expect(isTransactionType('transfer')).toBe(true)
    expect(isTransactionType('all')).toBe(false)
    expect(isTransactionType('')).toBe(false)
  })

  it('narrows category types', () => {
    expect(isCategoryType('expense')).toBe(true)
    expect(isCategoryType('income')).toBe(true)
    expect(isCategoryType('transfer')).toBe(false)
  })

  it('narrows recurrence cadences', () => {
    expect(isRecurrenceCadence('weekly')).toBe(true)
    expect(isRecurrenceCadence('monthly')).toBe(true)
    expect(isRecurrenceCadence('yearly')).toBe(true)
    expect(isRecurrenceCadence('daily')).toBe(false)
  })
})
