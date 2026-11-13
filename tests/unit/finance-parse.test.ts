import { describe, expect, it } from 'vitest'
import { ValidationError } from '#/lib/errors'
import {
  parseDisplayCurrency,
  parseNonNegativeAmount,
  parsePositiveAmount,
} from '#/lib/finance'

describe('parseNonNegativeAmount', () => {
  it('accepts zero and positive decimals', () => {
    expect(parseNonNegativeAmount('0')).toBe(0)
    expect(parseNonNegativeAmount('12.34')).toBe(12.34)
    expect(parseNonNegativeAmount('  5  ')).toBe(5)
  })

  it('accepts scientific notation via Number()', () => {
    expect(parseNonNegativeAmount('1e2')).toBe(100)
  })

  it('rejects empty, whitespace, junk, and negatives', () => {
    for (const raw of ['', '   ', 'abc', '-1', 'NaN']) {
      expect(() => parseNonNegativeAmount(raw)).toThrow(ValidationError)
    }
  })
})

describe('parsePositiveAmount', () => {
  it('accepts amounts greater than zero', () => {
    expect(parsePositiveAmount('0.01')).toBe(0.01)
    expect(parsePositiveAmount('12.345')).toBe(12.345)
  })

  it('rejects zero, empty, and junk', () => {
    for (const raw of ['0', '', '  ', 'abc', '-3']) {
      expect(() => parsePositiveAmount(raw)).toThrow(ValidationError)
    }
  })
})

describe('parseDisplayCurrency', () => {
  it('normalizes curated codes', () => {
    expect(parseDisplayCurrency('usd')).toBe('USD')
    expect(parseDisplayCurrency('EUR')).toBe('EUR')
  })

  it('rejects unknown or non-currency codes', () => {
    expect(() => parseDisplayCurrency('')).toThrow(ValidationError)
    expect(() => parseDisplayCurrency('ZZZ')).toThrow(ValidationError)
    expect(() => parseDisplayCurrency('US')).toThrow(ValidationError)
  })
})
