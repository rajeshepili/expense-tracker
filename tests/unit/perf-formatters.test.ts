import { describe, expect, it } from 'vitest'
import { formatIsoDate, formatYearMonth, money, percent } from '#/lib/finance'

const OPS = 100_000

function opsPerSec(fn: () => void): number {
  for (let i = 0; i < 1_000; i++) fn()
  const start = performance.now()
  for (let i = 0; i < OPS; i++) fn()
  const elapsed = performance.now() - start
  return Math.round(OPS / (elapsed / 1000))
}

describe('formatter performance', () => {
  it('money() stays correct and reports ops/sec', () => {
    const label = money(1234.56, 'USD')
    expect(label).toContain('1,234.56')
    const ops = opsPerSec(() => money(1234.56, 'USD'))
    console.log(`[perf] money() x${OPS}: ${ops} ops/sec`)
    expect(ops).toBeGreaterThan(0)
  })

  it('percent() stays correct and reports ops/sec', () => {
    expect(percent(0.42)).toBe('42%')
    const ops = opsPerSec(() => percent(0.42))
    console.log(`[perf] percent() x${OPS}: ${ops} ops/sec`)
    expect(ops).toBeGreaterThan(0)
  })

  it('formatIsoDate() stays correct and reports ops/sec', () => {
    expect(formatIsoDate('2026-11-14')).toMatch(/14/)
    expect(formatIsoDate('2026-11-14', true)).toMatch(/2026/)
    const ops = opsPerSec(() => formatIsoDate('2026-11-14'))
    console.log(`[perf] formatIsoDate() x${OPS}: ${ops} ops/sec`)
    expect(ops).toBeGreaterThan(0)
  })

  it('formatYearMonth() stays correct and reports ops/sec', () => {
    expect(formatYearMonth('2026-11')).toMatch(/2026/)
    const ops = opsPerSec(() => formatYearMonth('2026-11'))
    console.log(`[perf] formatYearMonth() x${OPS}: ${ops} ops/sec`)
    expect(ops).toBeGreaterThan(0)
  })
})
