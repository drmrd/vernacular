import { describe, expect, it } from 'vitest'
import { expectPoint } from '../bay/bay-house-test-support'
import { createRoof, type NewRoofEdge, type Point, type RoofGeometry } from '../index'
import {
  edgeIdsOf,
  geometryOf,
  GUTTER_ROOF_PLATE_MM,
  HOUSE_GUTTER,
} from './roof-gutter-samples-test-support'

const OVERHANG_MM = 300
const RAKE_OVERHANG_MM = 250
const DIGITS = 3

// The outer corners of the skewed box bay, as `outline-roof-over-a-skewed-bay.test.ts` pins them.
const WEST_AT_WALL: Point = { x: 3025, y: -75 }
const WEST_FRONT: Point = { x: 3025, y: -673.966 }
const EAST_FRONT: Point = { x: 4975, y: -701.049 }
const EAST_AT_WALL: Point = { x: 4975, y: -75 }

/** The roof over the bay against the house wall, with a box gutter on every eave. */
function roofOverTheBay(front: Pick<NewRoofEdge, 'kind' | 'gutter'>): RoofGeometry {
  return geometryOf(
    createRoof({
      id: 'over-the-bay',
      edges: [
        { id: 'west', start: WEST_AT_WALL, gutter: HOUSE_GUTTER },
        { id: 'front', start: WEST_FRONT, ...front },
        { id: 'east', start: EAST_FRONT, gutter: HOUSE_GUTTER },
        { id: 'wall', start: EAST_AT_WALL, kind: 'abutting' },
      ],
      pitch: 0.5,
      overhang: OVERHANG_MM,
      rakeOverhang: RAKE_OVERHANG_MM,
      plateHeight: GUTTER_ROOF_PLATE_MM,
    }),
  )
}

/** How far the point stands out from the slanted front, square to it. */
function outFromTheFront({ x, y }: Point): number {
  const run = { x: EAST_FRONT.x - WEST_FRONT.x, y: EAST_FRONT.y - WEST_FRONT.y }
  const cross = (x - WEST_FRONT.x) * run.y - (y - WEST_FRONT.y) * run.x
  return cross / Math.hypot(run.x, run.y)
}

describe('the box gutters of a hip roof over a skewed bay', () => {
  const gutters = () => roofOverTheBay({ kind: 'eave', gutter: HOUSE_GUTTER }).gutters

  it('run along the three eaves and close only where the roof meets the wall', () => {
    const { floors, ends } = gutters()

    expect(edgeIdsOf(floors)).toEqual(['east', 'front', 'west'])
    expect(edgeIdsOf(ends)).toEqual(['east', 'west'])
    expect(ends.some(({ atRake }) => atRake)).toBe(false)
  })

  it('run the front trough along the slant, as wide as the gutter over its whole length', () => {
    const front = gutters().sides.filter(({ edgeId }) => edgeId === 'front')

    const standOffs = front.flatMap(({ kind, from, to }) =>
      [from, to].map((point) => ({ kind, out: outFromTheFront(point) })),
    )

    expect(standOffs).toHaveLength(4)
    for (const { kind, out } of standOffs) {
      expect(out).toBeCloseTo(kind === 'front' ? OVERHANG_MM : 100, DIGITS)
    }
  })

  it('meet at both front corners in one line, though neither corner is square', () => {
    const { sides } = gutters()
    const cornersOf = (edgeId: string, kind: 'front' | 'back') =>
      sides
        .filter((side) => side.edgeId === edgeId && side.kind === kind)
        .flatMap(({ from, to }) => [from, to])
        .sort((a, b) => a.x - b.x)

    for (const kind of ['front', 'back'] as const) {
      const [westEnd, eastEnd] = cornersOf('front', kind)
      const southmost = (points: Point[]) => points.reduce((a, b) => (a.y < b.y ? a : b))
      expectPoint(southmost(cornersOf('west', kind)), westEnd as Point)
      expectPoint(southmost(cornersOf('east', kind)), eastEnd as Point)
    }
  })
})

describe('the box gutters of a gable roof over a skewed bay', () => {
  it('stop at the slanted rake with an end in its plane, on both sides', () => {
    const { floors, ends } = roofOverTheBay({ kind: 'gable' }).gutters
    const atRake = ends.filter((end) => end.atRake)

    expect(edgeIdsOf(floors)).toEqual(['east', 'west'])
    expect(edgeIdsOf(atRake)).toEqual(['east', 'west'])
    for (const { corners } of atRake) {
      for (const corner of corners) {
        expect(outFromTheFront(corner)).toBeCloseTo(RAKE_OVERHANG_MM, DIGITS)
      }
    }
  })
})
