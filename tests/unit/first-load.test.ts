import { describe, expect, it } from 'vitest'
import {
  FIRST_LOAD,
  firstLoadSettleFloorMs,
} from '#/components/ui/loader'

describe('firstLoadSettleFloorMs', () => {
  it('uses minLoopMs for boot-bound (minCycles 1)', () => {
    expect(firstLoadSettleFloorMs(1, FIRST_LOAD.cycleMs)).toBe(
      FIRST_LOAD.minLoopMs,
    )
  })

  it('uses full cycle dwell when minCycles >= 2', () => {
    expect(firstLoadSettleFloorMs(2, 3400)).toBe(6800)
  })
})
