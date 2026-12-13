import { describe, expect, it } from 'vitest'
import type { PlanBounds } from '../geometry/plan-bounds'
import type { Point } from '../model/types'
import type { UnderlaySceneNode } from './scene-graph'
import { around, sceneNode } from './scene-node-test-support'
import { UNDERLAY_HIT_PRIORITY, underlayHit } from './underlay-hit'

const TOLERANCE = 50
const TURN_PRECISION = 6

function underlayTurned(rotation: number, visible = true): UnderlaySceneNode {
  return sceneNode<UnderlaySceneNode>({
    id: 'underlay:u',
    kind: 'underlay',
    floorId: 'g',
    source: { kind: 'raster', image: { scope: 'project', contentHash: 'deadbeef' } },
    width: 100,
    height: 80,
    placement: { offset: { x: 500, y: 2000 }, millimetersPerPixel: 10, rotation },
    opacity: 1,
    visible,
  })
}

/**
 * An image 100 by 80 pixels at 10 mm per pixel, placed with its top-left corner at (500, 2000).
 * It spans 1000 mm toward +x and 800 mm toward -y, so its trace points run from (500, 1200) to
 * (1500, 2000).
 */
const upright = underlayTurned(0)

/**
 * The same image turned an eighth of a turn about its top-left corner. Its trace points are
 * (500, 2000), (1207.1, 2707.1), (1772.8, 2141.4), and (1065.7, 1434.3), so the box around them
 * runs from (500, 1434.3) to (1772.8, 2707.1).
 */
const diagonal = underlayTurned(Math.PI / 4)

const hidden = underlayTurned(0, false)

const INSIDE_DIAGONAL: Point = { x: 1136.4, y: 2070.7 }

function expectBoundsCloseTo(actual: PlanBounds, expected: PlanBounds): void {
  expect(actual.min.x).toBeCloseTo(expected.min.x, TURN_PRECISION)
  expect(actual.min.y).toBeCloseTo(expected.min.y, TURN_PRECISION)
  expect(actual.max.x).toBeCloseTo(expected.max.x, TURN_PRECISION)
  expect(actual.max.y).toBeCloseTo(expected.max.y, TURN_PRECISION)
}

describe('underlayHit', () => {
  it('bounds an upright underlay with the box around its trace points', () => {
    expectBoundsCloseTo(underlayHit.bounds(upright), {
      min: { x: 500, y: 1200 },
      max: { x: 1500, y: 2000 },
    })
  })

  it('bounds a turned underlay with the box around its turned trace points', () => {
    expectBoundsCloseTo(underlayHit.bounds(diagonal), {
      min: { x: 500, y: 1434.314575050762 },
      max: { x: 1772.7922061357854, y: 2707.1067811865473 },
    })
  })

  it('hits at distance 0 inside the trace points', () => {
    expect(underlayHit.hitTest(upright, { x: 1000, y: 1600 }, TOLERANCE)).toBe(0)
    expect(underlayHit.hitTest(diagonal, INSIDE_DIAGONAL, TOLERANCE)).toBe(0)
  })

  it('misses just outside the trace points, however large the tolerance', () => {
    expect(underlayHit.hitTest(upright, { x: 1530, y: 1600 }, TOLERANCE)).toBeNull()
    expect(underlayHit.hitTest(upright, { x: 1000, y: 2030 }, 5000)).toBeNull()
    expect(underlayHit.hitTest(upright, { x: 470, y: 1600 }, 5000)).toBeNull()
    expect(underlayHit.hitTest(upright, { x: 1000, y: 1170 }, 5000)).toBeNull()
  })

  it('misses in the corner of the bounding box that lies outside a turned underlay', () => {
    expect(underlayHit.hitTest(diagonal, { x: 550, y: 1500 }, TOLERANCE)).toBeNull()
    expect(underlayHit.hitTest(diagonal, { x: 1500, y: 2650 }, 5000)).toBeNull()
  })

  it('misses everywhere when it is not visible', () => {
    expect(underlayHit.hitTest(hidden, { x: 1000, y: 1600 }, 5000)).toBeNull()
  })

  it('crosses a rectangle over one corner of the trace points', () => {
    expect(underlayHit.crossesRect(upright, around({ x: 500, y: 2000 }, 40))).toBe(true)
  })

  it('crosses a rectangle inside the trace points', () => {
    expect(underlayHit.crossesRect(diagonal, around(INSIDE_DIAGONAL, 50))).toBe(true)
  })

  it('crosses a rectangle around the trace points', () => {
    expect(underlayHit.crossesRect(upright, around({ x: 1000, y: 1600 }, 5000))).toBe(true)
  })

  it('does not cross a rectangle that overlaps only the bounding box of a turned underlay', () => {
    expect(underlayHit.crossesRect(diagonal, around({ x: 550, y: 1500 }, 40))).toBe(false)
  })

  it('does not cross any rectangle when it is not visible', () => {
    expect(underlayHit.crossesRect(hidden, around({ x: 1000, y: 1600 }, 5000))).toBe(false)
  })

  it('has the underlay hit priority', () => {
    expect(underlayHit.hitPriority).toBe(UNDERLAY_HIT_PRIORITY)
  })
})
