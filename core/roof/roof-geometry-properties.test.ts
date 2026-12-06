import fc from 'fast-check'
import { describe, expect, it } from 'vitest'
import { rotatePoint, translatePoint } from '../geometry/point'
import type { Roof } from '../model/roof'
import type { Point } from '../model/types'
import { roofArbitrary } from './roof-arbitraries-test-support'
import { deriveRoofGeometry, type RoofGeometry } from './roof-geometry'
import { isSamePointSet } from './roof-samples-test-support'

const FLOOR = { defaultCeilingHeight: 2438 }
const RUNS = 200
const SEED = 20261209
const MAX_SHIFT_MM = 50000
const HEIGHT_TOLERANCE_MM = 0.05
const ORIGIN: Point = { x: 0, y: 0 }

type PointGroups = Record<string, Point[]>

/** Every plan point the geometry holds, grouped by the field that holds it. */
function planPointGroups(geometry: RoofGeometry): PointGroups {
  return {
    footprint: geometry.footprint,
    faces: geometry.faces.flatMap(({ corners }) => corners),
    lines: geometry.lines.flatMap(({ from, to }) => [from, to]),
    gableEndWalls: geometry.gableEndWalls.flatMap(({ from, to }) => [from, to]),
    soffits: geometry.soffits.flatMap(({ corners }) => corners),
    fascias: geometry.fascias.flatMap(({ from, to }) => [from, to]),
  }
}

/** Every height the geometry holds, in ascending order. */
function sortedHeights(geometry: RoofGeometry): number[] {
  return [
    geometry.plateHeight,
    ...geometry.faces.flatMap(({ corners }) => corners.map(({ height }) => height)),
    ...geometry.lines.flatMap(({ from, to }) => [from.height, to.height]),
    ...geometry.gableEndWalls.flatMap(({ pieces }) =>
      pieces.flatMap((piece) => [
        piece.topAtFrom,
        piece.topAtTo,
        piece.bottomAtFrom,
        piece.bottomAtTo,
      ]),
    ),
    ...geometry.soffits.map(({ height }) => height),
    ...geometry.fascias.flatMap(({ bottom, top }) => [bottom, top]),
  ].sort((a, b) => a - b)
}

/** The counts of each kind of derived part, and the kind of every line. */
function shapeOf(geometry: RoofGeometry) {
  return {
    faces: geometry.faces.map(({ edgeId, corners }) => `${edgeId}:${corners.length}`).sort(),
    lineKinds: geometry.lines.map(({ kind }) => kind).sort(),
    wallPieces: geometry.gableEndWalls.map(({ edgeId, pieces }) => `${edgeId}:${pieces.length}`),
    soffits: geometry.soffits.map(({ edgeId }) => edgeId).sort(),
    fascias: geometry.fascias.map(({ edgeId }) => edgeId).sort(),
    footprint: geometry.footprint.length,
  }
}

function withCornersMoved(roof: Roof, move: (point: Point) => Point): Roof {
  return { ...roof, outline: roof.outline.map((edge) => ({ ...edge, start: move(edge.start) })) }
}

function expectSameGeometryMoved(
  before: RoofGeometry,
  after: RoofGeometry,
  move: (point: Point) => Point,
): void {
  const expectedGroups = planPointGroups(before)
  const actualGroups = planPointGroups(after)
  for (const [group, points] of Object.entries(expectedGroups)) {
    const moved = points.map(move)
    expect(isSamePointSet(actualGroups[group] ?? [], moved), `plan points of ${group}`).toBe(true)
  }
  const expectedHeights = sortedHeights(before)
  const actualHeights = sortedHeights(after)
  expect(actualHeights).toHaveLength(expectedHeights.length)
  for (const [index, height] of expectedHeights.entries()) {
    expect(Math.abs((actualHeights[index] ?? NaN) - height)).toBeLessThanOrEqual(
      HEIGHT_TOLERANCE_MM,
    )
  }
  expect(shapeOf(after)).toEqual(shapeOf(before))
}

describe('deriveRoofGeometry over random roofs', () => {
  const options = { numRuns: RUNS, seed: SEED }

  it('moves every plan point with the corners when the corners move by a whole-millimeter vector', () => {
    const shift = fc.record({
      x: fc.integer({ min: -MAX_SHIFT_MM, max: MAX_SHIFT_MM }),
      y: fc.integer({ min: -MAX_SHIFT_MM, max: MAX_SHIFT_MM }),
    })

    fc.assert(
      fc.property(roofArbitrary, shift, (roof, delta) => {
        const move = (point: Point): Point => translatePoint(point, delta)

        expectSameGeometryMoved(
          deriveRoofGeometry(roof, FLOOR),
          deriveRoofGeometry(withCornersMoved(roof, move), FLOOR),
          move,
        )
      }),
      options,
    )
  })

  it('turns every plan point with the corners when the corners turn about the origin', () => {
    fc.assert(
      fc.property(
        roofArbitrary,
        fc.double({ min: 0, max: 2 * Math.PI, noNaN: true }),
        (roof, angle) => {
          const move = (point: Point): Point => rotatePoint(point, ORIGIN, angle)

          expectSameGeometryMoved(
            deriveRoofGeometry(roof, FLOOR),
            deriveRoofGeometry(withCornersMoved(roof, move), FLOOR),
            move,
          )
        },
      ),
      options,
    )
  })
})
