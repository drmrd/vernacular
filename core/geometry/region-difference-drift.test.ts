import { describe, expect, it } from 'vitest'
import type { Point } from '../model/types'
import { regionsArea, subtractFootprints, type PlanRegion } from './region-difference'

const ROOM_WIDTH_MM = 6000
const ROOM_DEPTH_MM = 4000
const ROOM_AREA_MM2 = ROOM_WIDTH_MM * ROOM_DEPTH_MM
const STACK_SIZE_MM = 610

function rectangle(min: Point, width: number, height: number): Point[] {
  return [
    { x: min.x, y: min.y },
    { x: min.x + width, y: min.y },
    { x: min.x + width, y: min.y + height },
    { x: min.x, y: min.y + height },
  ]
}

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

  function unionAreaOfChain(count: number, driftMm: number): number {
    const covered = (x: number): [number, number][] =>
      Array.from({ length: count }, (_, k) => k)
        .filter((k) => {
          const left = CHAIN_ORIGIN_MM + STACK_PITCH_MM * k
          return x >= left && x < left + STACK_SIZE_MM
        })
        .map((k) => [CHAIN_ORIGIN_MM + driftMm * k, CHAIN_ORIGIN_MM + driftMm * k + STACK_SIZE_MM])
    const breaks = Array.from({ length: count }, (_, k) => [
      CHAIN_ORIGIN_MM + STACK_PITCH_MM * k,
      CHAIN_ORIGIN_MM + STACK_PITCH_MM * k + STACK_SIZE_MM,
    ])
      .flat()
      .sort((a, b) => a - b)
    return breaks.slice(1).reduce((sum, right, index) => {
      const left = breaks[index] as number
      const spans = covered(left)
      const first = spans[0]
      const last = spans[spans.length - 1]
      return first && last ? sum + (right - left) * (last[1] - first[0]) : sum
    }, 0)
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
        Math.abs(regionsArea(result) - (ROOM_AREA_MM2 - unionAreaOfChain(count, driftMm))),
      ).toBeLessThan(AREA_TOLERANCE_MM2)
    },
  )
})
