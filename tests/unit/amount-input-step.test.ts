import { describe, expect, it } from 'vitest'
import {
  amountInputMode,
  amountInputStep,
  currencyFractionDigits,
} from '#/lib/finance'

describe('amountInputStep', () => {
  it('uses fine steps for decimal currencies on transactions', () => {
    expect(currencyFractionDigits('USD')).toBe(2)
    expect(amountInputStep('USD', 'transaction')).toBe(0.01)
    expect(amountInputMode('USD')).toBe('decimal')
  })

  it('uses whole-number steps for zero-decimal currencies', () => {
    expect(currencyFractionDigits('JPY')).toBe(0)
    expect(amountInputStep('JPY', 'transaction')).toBe(1)
    expect(amountInputStep('JPY', 'budget')).toBe(100)
    expect(amountInputMode('JPY')).toBe('numeric')
  })

  it('uses larger steps for budget and balance kinds', () => {
    expect(amountInputStep('USD', 'budget')).toBe(50)
    expect(amountInputStep('USD', 'balance')).toBe(10)
    expect(amountInputStep('USD', 'contribution')).toBe(10)
  })
})
