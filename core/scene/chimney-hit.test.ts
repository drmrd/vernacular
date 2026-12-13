import { describe, expect, it } from 'vitest'
import type { Point } from '../model/types'
import type { PlanBounds } from '../geometry/plan-bounds'
import { CHIMNEY_HIT_PRIORITY, chimneyHit } from './chimney-hit'
import type { ChimneySceneNode } from './chimney-scene-node'

const FIRST = 'floor-first'
const SECOND = 'floor-second'
const TURN_DEGREES = 30
const HALF_LENGTH = 300
const HALF_WIDTH = 150
const CENTER: Point = { x: 1000, y: 1000 }
const TOLERANCE = 50

/** A point in the turned stack's own frame: along its length, then along its width. */
function stackPoint(along: number, across: number): Point {
  const turn = (TURN_DEGREES * Math.PI) / 180
  const cos = Math.cos(turn)
  const sin = Math.sin(turn)
  return {
    x: CENTER.x + along * cos - across * sin,
    y: CENTER.y + along * sin + across * cos,
  }
}

const TURNED_STACK: ChimneySceneNode['corners'] = [
  stackPoint(HALF_LENGTH, -HALF_WIDTH),
  stackPoint(HALF_LENGTH, HALF_WIDTH),
  stackPoint(-HALF_LENGTH, HALF_WIDTH),
  stackPoint(-HALF_LENGTH, -HALF_WIDTH),
]

function stackNode(floorId: string): ChimneySceneNode {
  return {
    id: `chimney:stack:${floorId}`,
    kind: 'chimney',
    element: { kind: 'chimney', id: 'stack' },
    chimneyId: 'stack',
    floorId,
    corners: TURNED_STACK,
    bottom: 0,
    top: 6000,
    surface: { kind: 'chimney', chimneyId: 'stack' },
    roofOver: false,
  }
}

function around(point: Point, reach: number): PlanBounds {
  return {
    min: { x: point.x - reach, y: point.y - reach },
    max: { x: point.x + reach, y: point.y + reach },
  }
}

describe('chimneyHit', () => {
  const node = stackNode(FIRST)

  it('bounds the stack with the box around its four corners', () => {
    const xs = TURNED_STACK.map((corner) => corner.x)
    const ys = TURNED_STACK.map((corner) => corner.y)

    expect(chimneyHit.bounds(node)).toEqual({
      min: { x: Math.min(...xs), y: Math.min(...ys) },
      max: { x: Math.max(...xs), y: Math.max(...ys) },
    })
  })

  it('hits at distance 0 inside the stack', () => {
    expect(chimneyHit.hitTest(node, stackPoint(250, 100), TOLERANCE)).toBe(0)
  })

  it('misses in the part of the bounding box that lies outside the turned rectangle', () => {
    const bounds = chimneyHit.bounds(node)
    const insideBoxOutsideStack = { x: bounds.min.x + 30, y: bounds.min.y + 30 }

    expect(chimneyHit.hitTest(node, insideBoxOutsideStack, TOLERANCE)).toBeNull()
  })

  it('misses just outside an edge, within the tolerance', () => {
    const outsideEdge = stackPoint(HALF_LENGTH + TOLERANCE / 2, 0)

    expect(chimneyHit.hitTest(node, outsideEdge, TOLERANCE)).toBeNull()
  })

  it('answers the same for the segments of one stack on two floors', () => {
    const upstairs = stackNode(SECOND)
    const points = [stackPoint(0, 0), stackPoint(HALF_LENGTH + 20, 0), { x: 5000, y: 5000 }]

    for (const point of points) {
      expect(chimneyHit.hitTest(upstairs, point, TOLERANCE)).toBe(
        chimneyHit.hitTest(node, point, TOLERANCE),
      )
    }
    expect(chimneyHit.bounds(upstairs)).toEqual(chimneyHit.bounds(node))
  })

  it('crosses a rectangle over one corner of the stack', () => {
    expect(chimneyHit.crossesRect(node, around(TURNED_STACK[0], 40))).toBe(true)
  })

  it('crosses a rectangle inside the stack', () => {
    expect(chimneyHit.crossesRect(node, around(CENTER, 50))).toBe(true)
  })

  it('crosses a rectangle around the stack', () => {
    expect(chimneyHit.crossesRect(node, around(CENTER, 2000))).toBe(true)
  })

  it('does not cross a rectangle that overlaps only the bounding box', () => {
    const bounds = chimneyHit.bounds(node)
    const cornerOfBox = {
      min: { x: bounds.min.x + 5, y: bounds.min.y + 5 },
      max: { x: bounds.min.x + 65, y: bounds.min.y + 55 },
    }

    expect(chimneyHit.crossesRect(node, cornerOfBox)).toBe(false)
  })

  it('has the chimney hit priority', () => {
    expect(chimneyHit.hitPriority).toBe(CHIMNEY_HIT_PRIORITY)
  })
})
