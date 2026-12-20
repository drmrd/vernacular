import { expect, it } from 'vitest'
import type { Point } from '../model/types'
import { polygonArea } from './polygon'
import { regionsArea, subtractFootprints } from './region-difference'

const ROOM: readonly Point[] = [
  { x: 0, y: 0 },
  { x: 6000, y: 0 },
  { x: 6000, y: 4000 },
  { x: 0, y: 4000 },
]
/** A hole of 500 by 500 mm, clockwise as a region holds it. */
const HOLE: readonly Point[] = [
  { x: 1000, y: 1000 },
  { x: 1000, y: 1500 },
  { x: 1500, y: 1500 },
  { x: 1500, y: 1000 },
]
/** A stack of 600 by 600 mm that stands half inside the room on its north side. */
const STACK_ON_THE_WALL: readonly Point[] = [
  { x: 4000, y: 3700 },
  { x: 4600, y: 3700 },
  { x: 4600, y: 4300 },
  { x: 4000, y: 4300 },
]

it('keeps a hole that the region has when a footprint notches its outline elsewhere', () => {
  const regions = subtractFootprints({ outline: ROOM, holes: [HOLE] }, [STACK_ON_THE_WALL])

  expect(regions).toHaveLength(1)
  expect(regions[0]?.holes).toHaveLength(1)
  expect(polygonArea(regions[0]?.holes[0] ?? [])).toBeCloseTo(-(500 * 500), 3)
  expect(regionsArea(regions)).toBeCloseTo(6000 * 4000 - 500 * 500 - 600 * 300, 3)
})
