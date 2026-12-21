import { describe, expect, it } from 'vitest'
import type { Point } from '../model/types'
import { convexParts } from './convex-parts'
import { pointInPolygon, polygonArea } from './polygon'

const AREA_TOLERANCE_MM2 = 1
const HALF_TURN_DEGREES = 180
const QUARTER_TURN_DEGREES = 90
const RANDOM_RANGE = 2 ** 32
const GRID_STEP_MM = 100
const UNIT_STEPS = 20
const MIN_UNIT_MM = 1000
const SPREAD_MM = 20_000

/**
 * A porch outline of the report that was cut into parts that cover a piece of the house: eight
 * corners, right-angled up to rounding noise, turned about 12.6 degrees. The last digits matter, as
 * a clean outline turned by whole degrees does not fail.
 */
const NOISY_OUTLINE: Point[] = [
  { x: -5170.910356035789, y: 8527.11475763296 },
  { x: -7167.902327192959, y: -445.0315022503346 },
  { x: -3556.2816280181405, y: -1248.8946282189222 },
  { x: -2848.1726034836443, y: 1932.5191319903165 },
  { x: 1934.7845386667918, y: 867.9436408427268 },
  { x: 3028.1332114052148, y: 5780.173808285071 },
  { x: -1754.8239307452216, y: 6844.74929943266 },
  { x: -1559.2896568609704, y: 7723.251631664373 },
]

/** Right-angled outlines on a grid of one unit: an L, a U, a T, a plus, a Z, and a stair. */
const SHAPES: readonly (readonly [number, number][])[] = [
  [
    [0, 0],
    [3, 0],
    [3, 1],
    [1, 1],
    [1, 3],
    [0, 3],
  ],
  [
    [0, 0],
    [3, 0],
    [3, 3],
    [2, 3],
    [2, 1],
    [1, 1],
    [1, 3],
    [0, 3],
  ],
  [
    [0, 0],
    [3, 0],
    [3, 1],
    [2, 1],
    [2, 3],
    [1, 3],
    [1, 1],
    [0, 1],
  ],
  [
    [1, 0],
    [2, 0],
    [2, 1],
    [3, 1],
    [3, 2],
    [2, 2],
    [2, 3],
    [1, 3],
    [1, 2],
    [0, 2],
    [0, 1],
    [1, 1],
  ],
  [
    [0, 0],
    [2, 0],
    [2, 1],
    [3, 1],
    [3, 2],
    [1, 2],
    [1, 1],
    [0, 1],
  ],
  [
    [0, 0],
    [3, 0],
    [3, 1],
    [2, 1],
    [2, 2],
    [1, 2],
    [1, 3],
    [0, 3],
  ],
]

/** Seeds 525 to 3464 each gave parts that cover a piece outside the outline; 1 to 3 never did. */
const SEEDS = [1, 2, 3, 525, 1593, 2586, 2609, 2788, 3464]

/** A generator of numbers in [0, 1) that repeats for the same seed (mulberry32). */
function randomFrom(seed: number): () => number {
  let state = seed >>> 0
  return () => {
    state = (state + 0x6d2b79f5) >>> 0
    let mixed = Math.imul(state ^ (state >>> 15), state | 1)
    mixed ^= mixed + Math.imul(mixed ^ (mixed >>> 7), mixed | 61)
    return ((mixed ^ (mixed >>> 14)) >>> 0) / RANDOM_RANGE
  }
}

/** A right-angled outline of a seed, turned by a random angle and moved by a random distance. */
function turnedOutlineOfSeed(seed: number): Point[] {
  const random = randomFrom(seed)
  const shape = SHAPES[Math.floor(random() * SHAPES.length)] ?? []
  const unit = MIN_UNIT_MM + Math.floor(random() * UNIT_STEPS) * GRID_STEP_MM
  const radians = (random() * QUARTER_TURN_DEGREES * Math.PI) / HALF_TURN_DEGREES
  const moveX = Math.round((random() - 0.5) * SPREAD_MM)
  const moveY = Math.round((random() - 0.5) * SPREAD_MM)
  return shape.map(([x, y]) => ({
    x: moveX + x * unit * Math.cos(radians) - y * unit * Math.sin(radians),
    y: moveY + x * unit * Math.sin(radians) + y * unit * Math.cos(radians),
  }))
}

function centroidOf(part: readonly Point[]): Point {
  const sum = part.reduce((total, { x, y }) => ({ x: total.x + x, y: total.y + y }), { x: 0, y: 0 })
  return { x: sum.x / part.length, y: sum.y / part.length }
}

function absoluteAreaOf(parts: readonly Point[][]): number {
  return parts.reduce((sum, part) => sum + Math.abs(polygonArea(part)), 0)
}

function expectPartsToMakeUp(outline: readonly Point[]): void {
  const parts = convexParts(outline)

  expect(Math.abs(absoluteAreaOf(parts) - Math.abs(polygonArea(outline)))).toBeLessThan(
    AREA_TOLERANCE_MM2,
  )
  for (const part of parts) {
    expect(pointInPolygon(centroidOf(part), outline)).toBe(true)
  }
}

describe('convexParts of right-angled outlines that are turned by an angle that is not whole', () => {
  it('cuts the outline of the report into parts that add up to its area, in either winding', () => {
    expectPartsToMakeUp(NOISY_OUTLINE)
    expectPartsToMakeUp([...NOISY_OUTLINE].reverse())
  })

  it.each(SEEDS)(
    'cuts the turned outline of seed %i into parts inside it that add up to its area',
    (seed) => {
      expectPartsToMakeUp(turnedOutlineOfSeed(seed))
    },
  )
})
