import { describe, expect, it } from 'vitest'
import type { PlanPrimitive } from '../elements/plan-primitive'
import { createFloor } from '../model/factories'
import type { Point } from '../model/types'
import { wrapAroundPorch } from '../porch/porch-inside-corner-samples-test-support'
import { SAMPLE_PORCH_CONTEXT } from '../porch/porch-samples-test-support'
import { porchHit } from './porch-hit'
import { porchPlanPrimitives } from './porch-plan-primitives'
import { porchSceneNode } from './porch-scene-node'

const FLOOR_ID = 'floor-1'
const TOLERANCE = 50
const WRAP_AROUND_OUTLINE: Point[] = [
  { x: -2000, y: -2000 },
  { x: 10000, y: -2000 },
  { x: 10000, y: 0 },
  { x: 0, y: 0 },
  { x: 0, y: 6000 },
  { x: -2000, y: 6000 },
]

const node = porchSceneNode(wrapAroundPorch(), {
  floor: createFloor('Ground', {
    id: FLOOR_ID,
    elevation: SAMPLE_PORCH_CONTEXT.floor.elevation,
    defaultCeilingHeight: SAMPLE_PORCH_CONTEXT.floor.defaultCeilingHeight,
  }),
  gradeElevation: SAMPLE_PORCH_CONTEXT.gradeElevation,
})

const samePoint = (a: Point | undefined, b: Point): boolean => a?.x === b.x && a.y === b.y

function joinsPoints(primitive: PlanPrimitive, from: Point, to: Point): boolean {
  const { points } = primitive
  return points.some((point, index) => {
    const previous = points[index - 1]
    return (
      index > 0 &&
      ((samePoint(previous, from) && samePoint(point, to)) ||
        (samePoint(previous, to) && samePoint(point, from)))
    )
  })
}

describe('the plan of a wrap-around porch', () => {
  const plan = porchPlanPrimitives(node, { floorId: FLOOR_ID })

  it('draws one deck polygon with the six corners of the outline', () => {
    const decks = plan.filter(
      (primitive) =>
        primitive.shape === 'polygon' &&
        primitive.points.length === WRAP_AROUND_OUTLINE.length &&
        WRAP_AROUND_OUTLINE.every((corner, index) => {
          const point = primitive.points[index]
          return point?.x === corner.x && point.y === corner.y
        }),
    )

    expect(decks).toHaveLength(1)
  })

  it('draws no line between the two seam corners of the deck on the house wall', () => {
    const seam = plan.filter((primitive) =>
      joinsPoints(primitive, { x: -2000, y: 0 }, { x: 0, y: 0 }),
    )

    expect(seam).toHaveLength(0)
  })
})

describe('hitting a wrap-around porch', () => {
  it.each([
    ['the west arm', { x: -1000, y: 3000 }],
    ['the south arm', { x: 5000, y: -1000 }],
  ])('hits at distance 0 inside %s', (_name, point) => {
    expect(porchHit.hitTest(node, point, TOLERANCE)).toBe(0)
  })

  it.each([
    ['in the angle of the house', { x: 3000, y: 3000 }],
    ['beyond the outer corner', { x: -3000, y: -3000 }],
  ])('misses %s', (_name, point) => {
    expect(porchHit.hitTest(node, point, TOLERANCE)).toBeNull()
  })
})
