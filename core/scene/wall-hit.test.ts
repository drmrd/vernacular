import { describe, expect, it } from 'vitest'
import { linePath } from '../geometry/wall-path'
import type { Point } from '../model/types'
import type { WallSceneNode } from './scene-graph'
import { around, sceneNode } from './scene-node-test-support'
import { distanceToWallBody, WALL_HIT_PRIORITY, wallHit } from './wall-hit'

const TOLERANCE = 50
// Wider than half the thickness of these walls, so that it reaches past their faces.
const WIDE_TOLERANCE = 150

function wall(start: Point, end: Point): WallSceneNode {
  return sceneNode<WallSceneNode>({
    id: 'wall:w',
    kind: 'wall',
    floorId: 'g',
    path: linePath(start, end),
    thickness: 200,
  })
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

  it('hits at distance 0 between the faces of a slanted wall, whichever way it was drawn', () => {
    expect(wallHit.hitTest(slanted, besideSlanted(40), TOLERANCE)).toBe(0)
    expect(wallHit.hitTest(reversed, besideSlanted(-99), TOLERANCE)).toBe(0)
  })

  it('hits outside the body at the distance to the centerline, at right angles to it', () => {
    expect(wallHit.hitTest(slanted, besideSlanted(120), WIDE_TOLERANCE)).toBeCloseTo(120, 6)
    expect(wallHit.hitTest(reversed, besideSlanted(-120), WIDE_TOLERANCE)).toBeCloseTo(120, 6)
  })

  it('hits at the tolerance exactly at the tolerance', () => {
    const at = { x: 2000, y: WIDE_TOLERANCE }

    expect(wallHit.hitTest(level, at, WIDE_TOLERANCE)).toBe(WIDE_TOLERANCE)
  })

  it('misses outside the body beyond the tolerance', () => {
    expect(wallHit.hitTest(slanted, besideSlanted(110), TOLERANCE)).toBeNull()
    expect(wallHit.hitTest(level, { x: 2000, y: 101 }, TOLERANCE)).toBeNull()
  })

  it('reaches half a thickness past either end at distance 0', () => {
    expect(wallHit.hitTest(level, { x: 4090, y: 90 }, TOLERANCE)).toBe(0)
    expect(wallHit.hitTest(level, { x: -90, y: -90 }, TOLERANCE)).toBe(0)
  })

  it('measures from the path end beyond the body, not from the line it lies on', () => {
    expect(wallHit.hitTest(level, { x: 4130, y: 0 }, WIDE_TOLERANCE)).toBeCloseTo(130, 6)
    expect(wallHit.hitTest(level, { x: -130, y: 0 }, WIDE_TOLERANCE)).toBeCloseTo(130, 6)
    expect(wallHit.hitTest(level, { x: 4110, y: 0 }, TOLERANCE)).toBeNull()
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

describe('distanceToWallBody', () => {
  it('is 0 between the faces, however small the tolerance', () => {
    expect(distanceToWallBody(level, { x: 2000, y: 99 }, 1)).toBe(0)
  })

  it('is 0 exactly on a face', () => {
    expect(distanceToWallBody(level, { x: 2000, y: 100 }, 1)).toBe(0)
  })

  it('is 0 exactly half a thickness past an end', () => {
    expect(distanceToWallBody(level, { x: 4100, y: 0 }, TOLERANCE)).toBe(0)
  })

  it('hits a wall of no length within the tolerance of its point, with no NaN', () => {
    const near = distanceToWallBody(speck, { x: 520, y: 500 }, TOLERANCE)

    expect(distanceToWallBody(speck, { x: 500, y: 500 }, TOLERANCE)).toBe(0)
    expect(near).toBeGreaterThanOrEqual(0)
    expect(near).toBeLessThanOrEqual(20)
    expect(distanceToWallBody(speck, { x: 900, y: 500 }, TOLERANCE)).toBeNull()
  })
})

describe('the hit bounds of a wall', () => {
  it('hold its whole body, past both faces and both ends', () => {
    const box = wallHit.hitBounds?.(level)

    expect(box?.min.x).toBeLessThanOrEqual(-100)
    expect(box?.min.y).toBeLessThanOrEqual(-100)
    expect(box?.max.x).toBeGreaterThanOrEqual(4100)
    expect(box?.max.y).toBeGreaterThanOrEqual(100)
  })
})
