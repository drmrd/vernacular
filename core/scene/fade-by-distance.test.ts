import { describe, expect, it } from 'vitest'

import {
  FADE_FULL_DIAGONALS as BARREL_FADE_FULL_DIAGONALS,
  FADE_START_DIAGONALS as BARREL_FADE_START_DIAGONALS,
  distanceToRunRectangle as barrelDistanceToRunRectangle,
  fadeAmount as barrelFadeAmount,
} from '../index'
import {
  FADE_FULL_DIAGONALS,
  FADE_START_DIAGONALS,
  distanceToRunRectangle,
  fadeAmount,
} from './fade-by-distance'

const DIAGONAL = 10000
const PRECISION_DIGITS = 9

describe('fadeAmount', () => {
  it('is zero at and beyond the far fraction of the diagonal', () => {
    expect(fadeAmount(3500, DIAGONAL)).toBe(0)
    expect(fadeAmount(5000, DIAGONAL)).toBe(0)
  })

  it('is one at and inside the near fraction of the diagonal', () => {
    expect(fadeAmount(2000, DIAGONAL)).toBe(1)
    expect(fadeAmount(500, DIAGONAL)).toBe(1)
  })

  it('ramps in a straight line between the two fractions', () => {
    expect(fadeAmount(2750, DIAGONAL)).toBeCloseTo(0.5, PRECISION_DIGITS)
    expect(fadeAmount(3200, DIAGONAL)).toBeCloseTo(0.2, PRECISION_DIGITS)
  })

  it('is zero for an empty or zero-size framed box', () => {
    expect(fadeAmount(0, 0)).toBe(0)
    expect(fadeAmount(0, -1)).toBe(0)
  })

  it('exports the fade rule from the core barrel', () => {
    expect(barrelFadeAmount).toBe(fadeAmount)
    expect(barrelDistanceToRunRectangle).toBe(distanceToRunRectangle)
    expect(BARREL_FADE_START_DIAGONALS).toBe(FADE_START_DIAGONALS)
    expect(BARREL_FADE_FULL_DIAGONALS).toBe(FADE_FULL_DIAGONALS)
    expect(FADE_START_DIAGONALS).toBe(0.35)
    expect(FADE_FULL_DIAGONALS).toBe(0.2)
  })
})

describe('distanceToRunRectangle', () => {
  // A run along world X, from the floor to a 2700 mm wall top.
  const run = { line: { from: { x: 0, z: 0 }, to: { x: 4000, z: 0 } }, yMin: 0, yMax: 2700 }

  it('measures straight out from the middle of the run', () => {
    expect(distanceToRunRectangle({ x: 2000, y: 1600, z: 1500 }, run)).toBeCloseTo(1500)
  })

  it('measures to the nearer end beyond the run', () => {
    expect(distanceToRunRectangle({ x: 5000, y: 1000, z: 0 }, run)).toBeCloseTo(1000)
    expect(distanceToRunRectangle({ x: -2000, y: 1000, z: 0 }, run)).toBeCloseTo(2000)
  })

  it('adds the height gap for a camera above the run', () => {
    const camera = { x: 2000, y: run.yMax + 4000, z: 3000 }

    expect(distanceToRunRectangle(camera, run)).toBeCloseTo(5000)
  })

  it('measures an angled run to its own line, not its bounding box', () => {
    const angled = { ...run, line: { from: { x: 0, z: 0 }, to: { x: 4000, z: 4000 } } }
    const offset = 1000 / Math.SQRT2
    const camera = { x: 2000 + offset, y: 1600, z: 2000 - offset }

    expect(distanceToRunRectangle(camera, angled)).toBeCloseTo(1000)
  })

  it('is zero on the run itself', () => {
    expect(distanceToRunRectangle({ x: 1000, y: 1200, z: 0 }, run)).toBeCloseTo(0)
  })

  it('measures to the upright segment of a run whose line has zero length', () => {
    const point = { x: 1000, z: 2000 }
    const upright = { ...run, line: { from: point, to: point } }

    expect(distanceToRunRectangle({ x: 4000, y: 1600, z: 6000 }, upright)).toBeCloseTo(5000)
  })

  it('measures to a run lying far to one side of the origin', () => {
    const distant = { ...run, line: { from: { x: 10000, z: 20000 }, to: { x: 13000, z: 24000 } } }
    // 1000 mm straight out from the point a fifth of the way along the line.
    const camera = { x: 11400, y: 1600, z: 20200 }

    expect(distanceToRunRectangle(camera, distant)).toBeCloseTo(1000)
  })
})
