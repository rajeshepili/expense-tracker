import { describe, expect, it } from 'vitest'
import { formatIsoDate, formatYearMonth } from '#/lib/finance'

describe('locale-aware date display', () => {
  it('formats ISO dates without throwing', () => {
    const label = formatIsoDate('2026-11-13', true)
    expect(label).toMatch(/13/)
    expect(label).toMatch(/2026/)
  })

  it('formats year-month labels', () => {
    const label = formatYearMonth('2026-11')
    expect(label).toMatch(/2026/)
    expect(label.length).toBeGreaterThan(4)
  })
})
