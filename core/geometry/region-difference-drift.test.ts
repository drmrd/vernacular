import { describe, expect, it } from 'vitest'
import type { Point } from '../model/types'
import { regionsArea, subtractFootprints, type PlanRegion } from './region-difference'
import { rectangle } from './testing/region-fixtures'

const ROOM_WIDTH_MM = 6000
const ROOM_DEPTH_MM = 4000
const ROOM_AREA_MM2 = ROOM_WIDTH_MM * ROOM_DEPTH_MM
const STACK_SIZE_MM = 610

const room: PlanRegion = {
  outline: rectangle({ x: 0, y: 0 }, ROOM_WIDTH_MM, ROOM_DEPTH_MM),
  holes: [],
}

describe('subtractFootprints for a chain of footprints that drift by less than the tolerance each', () => {
  const STACK_PITCH_MM = 300
  const CHAIN_ORIGIN_MM = 1000
  const AREA_TOLERANCE_MM2 = 1

  function chainOf(count: number, driftMm: number): Point[][] {
    return Array.from({ length: count }, (_, k) =>
      rectangle(
        { x: CHAIN_ORIGIN_MM + STACK_PITCH_MM * k, y: CHAIN_ORIGIN_MM + driftMm * k },
        STACK_SIZE_MM,
        STACK_SIZE_MM,
      ),
    )
  }

  /**
   * The union of the stacks as if they did not drift. The drift adds under 0.6 mm2 to it, inside
   * the area tolerance, while a stack left out of the cut costs about 183,000 mm2.
   */
  function unionAreaWithoutDrift(count: number): number {
    return STACK_SIZE_MM * (STACK_SIZE_MM + STACK_PITCH_MM * (count - 1))
  }

  it.each([
    [3, 0.0009],
    [5, 0.0003],
    [4, 0.0005],
  ])(
    'takes all %i stacks out of the region when each sits %f mm off the one before',
    (count, driftMm) => {
      const result = subtractFootprints(room, chainOf(count, driftMm))

      expect(result).not.toEqual([room])
      expect(
        Math.abs(regionsArea(result) - (ROOM_AREA_MM2 - unionAreaWithoutDrift(count))),
      ).toBeLessThan(AREA_TOLERANCE_MM2)
    },
  )
})
