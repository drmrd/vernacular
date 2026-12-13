import { describe, expect, it } from 'vitest'
import type { PlanBounds } from '../geometry/plan-bounds'
import type { Point } from '../model/types'
import { DIMENSION_HIT_PRIORITY, dimensionHit } from './dimension-hit'
import type { DimensionSceneNode } from './scene-graph'
import { sceneNode } from './scene-node-test-support'

const TOLERANCE = 50
const OFFSET = 300

function dimension(start: Point, end: Point): DimensionSceneNode {
  return sceneNode<DimensionSceneNode>({
    id: 'dimension:d',
    kind: 'dimension',
    floorId: 'g',
    start,
    end,
    offset: OFFSET,
    length: Math.hypot(end.x - start.x, end.y - start.y),
  })
}

function around(point: Point, reach: number): PlanBounds {
  return {
    min: { x: point.x - reach, y: point.y - reach },
    max: { x: point.x + reach, y: point.y + reach },
  }
}

// Runs from (1000, 1000) along the 3-4-5 direction (0.6, 0.8) for 5000 mm.
const slanted = dimension({ x: 1000, y: 1000 }, { x: 4000, y: 5000 })
const reversed = dimension({ x: 4000, y: 5000 }, { x: 1000, y: 1000 })
const level = dimension({ x: 0, y: 0 }, { x: 4000, y: 0 })
const diagonal = dimension({ x: 0, y: 0 }, { x: 4000, y: 4000 })
const speck = dimension({ x: 500, y: 500 }, { x: 500, y: 500 })

// The point at right angles to the slanted dimension, 1000 mm along it, `offset` to its positive side.
function besideSlanted(offset: number): Point {
  return { x: 1600 - 0.8 * offset, y: 1800 + 0.6 * offset }
}

describe('dimensionHit', () => {
  it('bounds a dimension with the box around start and end, whichever way it was drawn', () => {
    const box = { min: { x: 1000, y: 1000 }, max: { x: 4000, y: 5000 } }

    expect(dimensionHit.bounds(slanted)).toEqual(box)
    expect(dimensionHit.bounds(reversed)).toEqual(box)
  })

  it('bounds a dimension of no length with its single point', () => {
    expect(dimensionHit.bounds(speck)).toEqual({
      min: { x: 500, y: 500 },
      max: { x: 500, y: 500 },
    })
  })

  it('hits at distance 0 on the segment between start and end', () => {
    expect(dimensionHit.hitTest(slanted, besideSlanted(0), TOLERANCE)).toBeCloseTo(0, 6)
    expect(dimensionHit.hitTest(level, { x: 2000, y: 0 }, TOLERANCE)).toBe(0)
  })

  it('hits at the distance to the segment, measured at right angles to a slanted one', () => {
    expect(dimensionHit.hitTest(slanted, besideSlanted(40), TOLERANCE)).toBeCloseTo(40, 6)
    expect(dimensionHit.hitTest(reversed, besideSlanted(-40), TOLERANCE)).toBeCloseTo(40, 6)
  })

  it('hits at the tolerance exactly at the tolerance', () => {
    expect(dimensionHit.hitTest(level, { x: 2000, y: TOLERANCE }, TOLERANCE)).toBe(TOLERANCE)
  })

  it('misses beyond the tolerance', () => {
    expect(dimensionHit.hitTest(slanted, besideSlanted(60), TOLERANCE)).toBeNull()
    expect(dimensionHit.hitTest(level, { x: 2000, y: TOLERANCE + 1 }, TOLERANCE)).toBeNull()
  })

  it('measures from start and end, not from the line they lie on', () => {
    expect(dimensionHit.hitTest(level, { x: 4030, y: 0 }, TOLERANCE)).toBeCloseTo(30, 6)
    expect(dimensionHit.hitTest(level, { x: -30, y: 0 }, TOLERANCE)).toBeCloseTo(30, 6)
    expect(dimensionHit.hitTest(level, { x: 4060, y: 0 }, TOLERANCE)).toBeNull()
  })

  it('does not hit where the dimension line is drawn, offset from the segment', () => {
    expect(dimensionHit.hitTest(level, { x: 2000, y: OFFSET }, TOLERANCE)).toBeNull()
  })

  it('hits a dimension of no length near its single point and not far from it', () => {
    expect(dimensionHit.hitTest(speck, { x: 520, y: 500 }, TOLERANCE)).toBeCloseTo(20, 6)
    expect(dimensionHit.hitTest(speck, { x: 900, y: 500 }, TOLERANCE)).toBeNull()
  })

  it('crosses a rectangle that the segment passes through', () => {
    expect(dimensionHit.crossesRect(slanted, around(besideSlanted(0), 40))).toBe(true)
  })

  it('crosses a rectangle that the segment only touches', () => {
    const resting = { min: { x: 1000, y: -100 }, max: { x: 1500, y: 0 } }

    expect(dimensionHit.crossesRect(level, resting)).toBe(true)
  })

  it('does not cross a rectangle that overlaps only the bounding box of a diagonal', () => {
    const cornerOfBox = { min: { x: 3000, y: 500 }, max: { x: 3500, y: 1000 } }

    expect(dimensionHit.crossesRect(diagonal, cornerOfBox)).toBe(false)
  })

  it('does not cross a rectangle over the offset dimension line only', () => {
    expect(dimensionHit.crossesRect(level, around({ x: 2000, y: OFFSET }, 100))).toBe(false)
  })

  it('has the dimension hit priority', () => {
    expect(dimensionHit.hitPriority).toBe(DIMENSION_HIT_PRIORITY)
  })
})
