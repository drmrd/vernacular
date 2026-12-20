import { describe, expect, it } from 'vitest'
import type { Porch } from '../model/porch'
import type { Point } from '../model/types'
import { createPorch } from '../porch/create-porch'
import { deriveJoinedRoofGeometry } from './joined-roof-geometry'
import { between, hasLine, hasLineThrough, ofKind } from './joined-roof-lines-test-support'
import { oneStory, placedOf, surfaceOf } from './joined-roof-samples-test-support'
import { placedRoofBodies } from './placed-roof-bodies'
import type { RoofGeometry } from './roof-geometry'
import { othersOf } from './visible-roof-faces-test-support'

const DECK_DROP_MM = 450
const PLATE_HEIGHT_MM = 2400
const PITCH = 0.25
const OVERHANG_MM = 300
const HEIGHT_DIGITS = 6

/** The porch to the south of the house, from the corner x = 0 east along the south face. */
const SOUTH_PORCH_ID = 'porch-south'
/** The porch west of the house, whose roof owns the corner square. */
const WEST_PORCH_ID = 'porch-west'

/** A rectangle porch 2000 deep whose edges are named for the side they face. */
function porchOf(id: string, [west, south, east, north]: readonly number[]): Porch {
  if (west === undefined || south === undefined || east === undefined || north === undefined) {
    throw new Error('A porch needs west, south, east and north')
  }
  return createPorch({
    id,
    edges: [
      { id: 'south', start: { x: west, y: south } },
      { id: 'east', start: { x: east, y: south } },
      { id: 'north', start: { x: east, y: north } },
      { id: 'west', start: { x: west, y: north } },
    ],
    deckDrop: DECK_DROP_MM,
    plateHeight: PLATE_HEIGHT_MM,
    roof: { pitch: PITCH, overhang: OVERHANG_MM },
  })
}

function withAttached(porch: Porch, edgeIds: string[]): Porch {
  return {
    ...porch,
    outline: porch.outline.map((edge) =>
      edgeIds.includes(edge.id) ? { ...edge, kind: 'attached' as const } : edge,
    ),
  }
}

/**
 * Two porches that touch at the south-west corner of a house 10000 by 6000: one along the south
 * face from x = 0, one up the west face from y = -2000. Their shared side, on x = 0, is attached
 * on both.
 */
function touchingPorches() {
  return oneStory(
    [],
    [
      withAttached(porchOf(SOUTH_PORCH_ID, [0, -2000, 10000, 0]), ['north', 'west']),
      withAttached(porchOf(WEST_PORCH_ID, [-2000, -2000, 0, 6000]), ['east']),
    ],
  )
}

function geometryOf(roofId: string): RoofGeometry {
  const project = touchingPorches()
  const placed = placedOf(project, roofId)
  return deriveJoinedRoofGeometry(placed, othersOf(placedRoofBodies(project), placed))
}

function heightOn(roofId: string, edgeId: string, point: Point): number {
  const { plane } = surfaceOf(placedOf(touchingPorches(), roofId), edgeId)
  return plane.base + plane.gradient.x * point.x + plane.gradient.y * point.y
}

const SEAM_POINTS: Point[] = [
  { x: 0, y: -2000 },
  { x: 0, y: -1000 },
  { x: 0, y: 0 },
]

describe('two porch roofs that touch along an attached seam', () => {
  it('give one hip, from the outer corner of the eaves to the corner of the house', () => {
    const hips = ofKind(geometryOf(WEST_PORCH_ID).lines, 'hip')

    expect(hasLine(hips, between([-2300, -2300, 2325], [0, 0, 2900]))).toBe(true)
  })

  it.each(SEAM_POINTS)('have the same south slope height at the seam point $y', (point) => {
    const west = heightOn(WEST_PORCH_ID, 'south', point)
    const south = heightOn(SOUTH_PORCH_ID, 'south', point)

    expect(south).toBeCloseTo(west, HEIGHT_DIGITS)
  })

  it('each list an abutment line along the seam', () => {
    const seamMiddle = { x: 0, y: -1000 }

    expect(hasLineThrough(geometryOf(SOUTH_PORCH_ID).lines, 'abutment', seamMiddle)).toBe(true)
    expect(hasLineThrough(geometryOf(WEST_PORCH_ID).lines, 'abutment', seamMiddle)).toBe(true)
  })
})
