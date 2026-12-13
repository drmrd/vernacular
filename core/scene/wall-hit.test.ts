import { describe, expect, it } from 'vitest'
import type { PlanBounds } from '../geometry/plan-bounds'
import { linePath } from '../geometry/wall-path'
import type { Point } from '../model/types'
import type { WallSceneNode } from './scene-graph'
import { sceneNode } from './scene-node-test-support'
import { WALL_HIT_PRIORITY, wallHit } from './wall-hit'

const TOLERANCE = 50

function wall(start: Point, end: Point): WallSceneNode {
  return sceneNode<WallSceneNode>({
    id: 'wall:w',
    kind: 'wall',
    floorId: 'g',
    path: linePath(start, end),
    thickness: 200,
  })
}

function around(point: Point, reach: number): PlanBounds {
  return {
    min: { x: point.x - reach, y: point.y - reach },
    max: { x: point.x + reach, y: point.y + reach },
  }
}

// Runs from (1000, 1000) along the 3-4-5 direction (0.6, 0.8) for 5000 mm.
const slanted = wall({ x: 1000, y: 1000 }, { x: 4000, y: 5000 })
const reversed = wall({ x: 4000, y: 5000 }, { x: 1000, y: 1000 })
const level = wall({ x: 0, y: 0 }, { x: 4000, y: 0 })
const diagonal = wall({ x: 0, y: 0 }, { x: 4000, y: 4000 })
const speck = wall({ x: 500, y: 500 }, { x: 500, y: 500 })

// The point at right angles to the slanted wall, 1000 mm along it, `offset` to its positive side.
function besideSlanted(offset: number): Point {
  return { x: 1600 - 0.8 * offset, y: 1800 + 0.6 * offset }
}

describe('wallHit', () => {
  it('bounds a wall with the box around its two ends, whichever way it was drawn', () => {
    const box = { min: { x: 1000, y: 1000 }, max: { x: 4000, y: 5000 } }

    expect(wallHit.bounds(slanted)).toEqual(box)
    expect(wallHit.bounds(reversed)).toEqual(box)
  })

  it('bounds a wall of no length with its single point', () => {
    expect(wallHit.bounds(speck)).toEqual({ min: { x: 500, y: 500 }, max: { x: 500, y: 500 } })
  })

  it('hits at distance 0 on the centerline', () => {
    expect(wallHit.hitTest(slanted, besideSlanted(0), TOLERANCE)).toBeCloseTo(0, 6)
    expect(wallHit.hitTest(level, { x: 2000, y: 0 }, TOLERANCE)).toBe(0)
  })

  it('hits at the distance to the centerline, measured at right angles to a slanted wall', () => {
    expect(wallHit.hitTest(slanted, besideSlanted(40), TOLERANCE)).toBeCloseTo(40, 6)
    expect(wallHit.hitTest(reversed, besideSlanted(-40), TOLERANCE)).toBeCloseTo(40, 6)
  })

  it('hits at the tolerance exactly at the tolerance', () => {
    expect(wallHit.hitTest(level, { x: 2000, y: TOLERANCE }, TOLERANCE)).toBe(TOLERANCE)
  })

  it('misses beyond the tolerance', () => {
    expect(wallHit.hitTest(slanted, besideSlanted(60), TOLERANCE)).toBeNull()
    expect(wallHit.hitTest(level, { x: 2000, y: TOLERANCE + 1 }, TOLERANCE)).toBeNull()
  })

  it('measures from the path end past either end, not from the line it lies on', () => {
    expect(wallHit.hitTest(level, { x: 4030, y: 0 }, TOLERANCE)).toBeCloseTo(30, 6)
    expect(wallHit.hitTest(level, { x: -30, y: 0 }, TOLERANCE)).toBeCloseTo(30, 6)
    expect(wallHit.hitTest(level, { x: 4060, y: 0 }, TOLERANCE)).toBeNull()
    expect(wallHit.hitTest(slanted, { x: 400, y: 200 }, TOLERANCE)).toBeNull()
  })

  it('hits a wall of no length near its single point and not far from it', () => {
    expect(wallHit.hitTest(speck, { x: 520, y: 500 }, TOLERANCE)).toBeCloseTo(20, 6)
    expect(wallHit.hitTest(speck, { x: 900, y: 500 }, TOLERANCE)).toBeNull()
  })

  it('crosses a rectangle that the centerline passes through', () => {
    expect(wallHit.crossesRect(slanted, around(besideSlanted(0), 40))).toBe(true)
  })

  it('crosses a rectangle that the centerline only touches', () => {
    const resting = { min: { x: 1000, y: -100 }, max: { x: 1500, y: 0 } }

    expect(wallHit.crossesRect(level, resting)).toBe(true)
  })

  it('does not cross a rectangle that overlaps only the bounding box of a diagonal wall', () => {
    const cornerOfBox = { min: { x: 3000, y: 500 }, max: { x: 3500, y: 1000 } }

    expect(wallHit.crossesRect(diagonal, cornerOfBox)).toBe(false)
  })

  it('does not cross a rectangle beside the wall', () => {
    expect(wallHit.crossesRect(level, around({ x: 2000, y: 500 }, 100))).toBe(false)
  })

  it('has the wall hit priority', () => {
    expect(wallHit.hitPriority).toBe(WALL_HIT_PRIORITY)
  })
})
