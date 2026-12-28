import { describe, expect, it } from 'vitest'
import { exteriorRegionRef, facetWallId, type Point } from '../../core'
import { houseFloor } from '../../core/bay/bay-house-test-support'
import { SKEWED_BOX } from '../../core/bay/bay-two-depths-face-test-support'
import {
  FINISHES,
  HALF_WALL_MM,
  MID,
  REACH_MM,
  finishesAt,
  markedAt,
  markedPlanOf,
  planOf,
  storyCladding,
  stripsIn,
} from './cladding-on-the-plan-test-support'
import { DEFAULT_PLAN_SCALE } from './viewport'

// The centerline of the front runs from 3100 to 4900 along the south wall, and from 600 to 625 out.
const FRONT_START: Point = { x: 3100, y: -600 }
const FRONT_LENGTH_MM = Math.hypot(1800, 25)
const ALONG_FRONT: Point = { x: 1800 / FRONT_LENGTH_MM, y: -25 / FRONT_LENGTH_MM }
const FRONT_OUTSIDE = exteriorRegionRef(facetWallId('bay-1', 1), 'right')

/** A place by the front: how far along its centerline, and how far out from it. */
function byTheFront(alongMm: number, outMm: number): Point {
  return {
    x: FRONT_START.x + alongMm * ALONG_FRONT.x + outMm * ALONG_FRONT.y,
    y: FRONT_START.y + alongMm * ALONG_FRONT.y - outMm * ALONG_FRONT.x,
  }
}

/** How far out from the centerline of the front a point lies. */
function outFromTheFront({ x, y }: Point): number {
  return (x - FRONT_START.x) * ALONG_FRONT.y - (y - FRONT_START.y) * ALONG_FRONT.x
}

/** Both sides of the bay and both ends of its front, this far out from the centerline of its facet. */
const facesAt = (outMm: number): Record<string, Point> => ({
  rightSide: { x: 3100 - outMm, y: -300 },
  frontByTheRightSide: byTheFront(100, outMm),
  frontByTheLeftSide: byTheFront(FRONT_LENGTH_MM - 100, outMm),
  leftSide: { x: 4900 + outMm, y: -300 },
})
/** The middle of the light mark beside a finish strip, which reaches 2 px past the strip. */
const MARK_MID = HALF_WALL_MM + REACH_MM + 1 / DEFAULT_PLAN_SCALE
const HOUSE = houseFloor([{ ...SKEWED_BOX.bay, facets: [{}, {}, {}] }])

describe('the cladding of a bay whose front is not along the wall, on the plan', () => {
  it('runs along the front and both sides, and not indoors', () => {
    const plan = planOf(HOUSE, [storyCladding(FINISHES.stucco)])

    expect(finishesAt(plan, facesAt(MID))).toEqual({
      rightSide: ['stucco'],
      frontByTheRightSide: ['stucco'],
      frontByTheLeftSide: ['stucco'],
      leftSide: ['stucco'],
    })
    expect(Object.values(finishesAt(plan, facesAt(-MID))).flat()).toEqual([])
  })

  it('follows the slant of the front from corner to corner for a cladding of its own', () => {
    const entries = [storyCladding(FINISHES.stucco), [FRONT_OUTSIDE, FINISHES.clapboard] as const]
    const plan = planOf(HOUSE, entries)

    const strips = stripsIn(plan, FINISHES.clapboard)

    expect(strips).toHaveLength(1)
    const outward = strips[0]!.map((corner) => outFromTheFront(corner).toFixed(2)).sort()
    const [inner, outer] = [HALF_WALL_MM, HALF_WALL_MM + REACH_MM].map((mm) => mm.toFixed(2))
    expect(new Set(outward)).toEqual(new Set([inner, outer]))
  })

  it('is marked on the front alone while the front is the active surface', () => {
    const plan = markedPlanOf(HOUSE, { active: FRONT_OUTSIDE })

    expect(markedAt(plan, facesAt(MARK_MID))).toEqual(['frontByTheRightSide', 'frontByTheLeftSide'])
  })
})
