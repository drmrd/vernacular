import { describe, expect, it } from 'vitest'
import type { PlanBounds } from '../geometry/plan-bounds'
import type { Point } from '../model/types'
import type { StairSceneNode } from './scene-graph'
import { around, sceneNode } from './scene-node-test-support'
import { STAIR_HIT_PRIORITY, stairHit } from './stair-hit'

const TOLERANCE = 50
const TURN_PRECISION = 6

function stairAt(rotation: number): StairSceneNode {
  return sceneNode<StairSceneNode>({
    id: 'stair:s',
    kind: 'stair',
    floorId: 'g',
    wellFloorId: 'upper',
    runType: 'straight',
    position: { x: 0, y: 0 },
    width: 1000,
    length: 3000,
    rotation,
  })
}

/** A run 1000 mm across and 3000 mm long, so its footprint is x 0 to 1000 and y 0 to 3000. */
const straight = stairAt(0)

/** The same run turned a quarter turn, which swings it onto x -3000 to 0 and y 0 to 1000. */
const quarterTurned = stairAt(Math.PI / 2)

/**
 * The same run turned an eighth of a turn. Its corners are (0, 0), (707.1, 707.1),
 * (-1414.2, 2828.4), and (-2121.3, 2121.3), so the box around it runs from (-2121.3, 0) to
 * (707.1, 2828.4).
 */
const diagonal = stairAt(Math.PI / 4)

/** The point `across` along the turned run's width and `along` its length, from its position. */
function onDiagonal(across: number, along: number): Point {
  const side = Math.SQRT1_2
  return { x: (across - along) * side, y: (across + along) * side }
}

function expectBoundsCloseTo(actual: PlanBounds, expected: PlanBounds): void {
  expect(actual.min.x).toBeCloseTo(expected.min.x, TURN_PRECISION)
  expect(actual.min.y).toBeCloseTo(expected.min.y, TURN_PRECISION)
  expect(actual.max.x).toBeCloseTo(expected.max.x, TURN_PRECISION)
  expect(actual.max.y).toBeCloseTo(expected.max.y, TURN_PRECISION)
}

describe('stairHit', () => {
  it('bounds a straight run with the box around its footprint', () => {
    expectBoundsCloseTo(stairHit.bounds(straight), {
      min: { x: 0, y: 0 },
      max: { x: 1000, y: 3000 },
    })
  })

  it('bounds a run turned a quarter turn with the box around its swung footprint', () => {
    expectBoundsCloseTo(stairHit.bounds(quarterTurned), {
      min: { x: -3000, y: 0 },
      max: { x: 0, y: 1000 },
    })
  })

  it('bounds a run turned an eighth of a turn with the box around its corners', () => {
    expectBoundsCloseTo(stairHit.bounds(diagonal), {
      min: { x: -2121.3203435596, y: 0 },
      max: { x: 707.1067811865, y: 2828.4271247462 },
    })
  })

  it('hits at distance 0 inside the footprint', () => {
    expect(stairHit.hitTest(straight, { x: 500, y: 1500 }, TOLERANCE)).toBe(0)
    expect(stairHit.hitTest(quarterTurned, { x: -1500, y: 500 }, TOLERANCE)).toBe(0)
    expect(stairHit.hitTest(diagonal, onDiagonal(500, 1500), TOLERANCE)).toBe(0)
  })

  it('misses just outside the footprint, however large the tolerance', () => {
    expect(stairHit.hitTest(straight, { x: 1030, y: 1500 }, TOLERANCE)).toBeNull()
    expect(stairHit.hitTest(straight, { x: 500, y: -30 }, 5000)).toBeNull()
    expect(stairHit.hitTest(quarterTurned, { x: 500, y: 1500 }, 5000)).toBeNull()
  })

  it('misses just past either side or end of a turned footprint, however large the tolerance', () => {
    expect(stairHit.hitTest(diagonal, onDiagonal(1030, 1500), 5000)).toBeNull()
    expect(stairHit.hitTest(diagonal, onDiagonal(-30, 1500), 5000)).toBeNull()
    expect(stairHit.hitTest(diagonal, onDiagonal(500, 3030), 5000)).toBeNull()
    expect(stairHit.hitTest(diagonal, onDiagonal(500, -30), 5000)).toBeNull()
  })

  it('misses in the corner of the bounding box that lies outside a turned footprint', () => {
    const insideBoxOutsideStair = { x: 600, y: 2700 }

    expect(stairHit.hitTest(diagonal, insideBoxOutsideStair, TOLERANCE)).toBeNull()
    expect(stairHit.hitTest(diagonal, insideBoxOutsideStair, 5000)).toBeNull()
  })

  it('crosses a rectangle over one corner of the footprint', () => {
    expect(stairHit.crossesRect(straight, around({ x: 1000, y: 3000 }, 40))).toBe(true)
    expect(stairHit.crossesRect(diagonal, around({ x: 707.1, y: 707.1 }, 40))).toBe(true)
  })

  it('crosses a rectangle inside the footprint', () => {
    expect(stairHit.crossesRect(diagonal, around(onDiagonal(500, 1500), 50))).toBe(true)
  })

  it('crosses a rectangle around the footprint', () => {
    expect(stairHit.crossesRect(diagonal, around({ x: 0, y: 1400 }, 5000))).toBe(true)
  })

  it('does not cross a rectangle that overlaps only the bounding box of a turned footprint', () => {
    expect(stairHit.crossesRect(diagonal, around({ x: 600, y: 2700 }, 100))).toBe(false)
  })

  it('has the stair hit priority', () => {
    expect(stairHit.hitPriority).toBe(STAIR_HIT_PRIORITY)
  })
})
