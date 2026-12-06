import fc from 'fast-check'
import { describe, expect, it } from 'vitest'
import { rotatePoint, translatePoint } from '../geometry/point'
import { pointOnSegment } from '../geometry/segment'
import { LENGTH_TOLERANCE_MM } from '../geometry/tolerance'
import type { Roof } from '../model/roof'
import type { Point } from '../model/types'
import {
  multiBentEaveRoofArbitrary,
  nearStraightEaveRoofArbitrary,
  roofArbitrary,
  SLOW_PROPERTY_TIMEOUT_MS,
} from './roof-arbitraries-test-support'
import { deriveRoofGeometry, type RoofGeometry } from './roof-geometry'
import { isSamePointSet, planArea } from './roof-samples-test-support'

const FLOOR = { defaultCeilingHeight: 2438 }
const RUNS = 200
const SEED = 20261209
const MAX_SHIFT_MM = 50000
// The plan's bound for heights that carry no point; measured error stays under 1.2e-4 mm.
const HEIGHT_TOLERANCE_MM = 0.05
const AREA_RELATIVE_TOLERANCE = 1e-6
const ORIGIN: Point = { x: 0, y: 0 }

type PointGroups = Record<string, Point[]>

/**
 * Every plan point the geometry holds except the footprint, grouped by the field that holds it.
 * Face and line points keep their heights, so a move must carry each height with its point.
 */
function planPointGroups(geometry: RoofGeometry): PointGroups {
  return {
    faces: geometry.faces.flatMap(({ corners }) => corners),
    lines: geometry.lines.flatMap(({ from, to }) => [from, to]),
    gableEndWalls: geometry.gableEndWalls.flatMap(({ from, to }) => [from, to]),
    soffits: geometry.soffits.flatMap(({ corners }) => corners),
    fascias: geometry.fascias.flatMap(({ from, to }) => [from, to]),
  }
}

/** The heights that belong to no face or line point, in ascending order. */
function sortedLooseHeights(geometry: RoofGeometry): number[] {
  return [
    geometry.plateHeight,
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
    wallPieces: geometry.gableEndWalls
      .map(({ edgeId, pieces }) => `${edgeId}:${pieces.length}`)
      .sort(),
    soffits: geometry.soffits.map(({ edgeId }) => edgeId).sort(),
    fascias: geometry.fascias.map(({ edgeId }) => edgeId).sort(),
    footprint: geometry.footprint.length,
  }
}

/** Each gable wall's pieces as distances along its edge, keyed by the edge; they ignore the move. */
function wallSpansByEdge(geometry: RoofGeometry): Map<string, Point[]> {
  return new Map(
    geometry.gableEndWalls.map(({ edgeId, pieces }) => [
      edgeId,
      pieces.map(({ fromMm, toMm }) => ({ x: fromMm, y: toMm })),
    ]),
  )
}

function withCornersMoved(roof: Roof, move: (point: Point) => Point): Roof {
  return { ...roof, outline: roof.outline.map((edge) => ({ ...edge, start: move(edge.start) })) }
}

function liesOnOutline(point: Point, outline: readonly Point[]): boolean {
  return outline.some((start, index) =>
    pointOnSegment(
      point,
      start,
      outline[(index + 1) % outline.length] ?? start,
      LENGTH_TOLERANCE_MM,
    ),
  )
}

/**
 * Compares the footprints as regions. A corner at a near-straight bend can slide about 2 mm along
 * the line while the outline stays put, so a corner-by-corner comparison would be wrong.
 */
function expectSameFootprintMoved(
  before: readonly Point[],
  after: readonly Point[],
  move: (point: Point) => Point,
): void {
  const moved = before.map(move)
  expect(
    moved.filter((corner) => !liesOnOutline(corner, after)),
    'moved corners off the new outline',
  ).toEqual([])
  expect(
    after.filter((corner) => !liesOnOutline(corner, moved)),
    'new corners off the moved outline',
  ).toEqual([])
  expect(Math.abs(planArea(after) - planArea(moved))).toBeLessThanOrEqual(
    planArea(moved) * AREA_RELATIVE_TOLERANCE,
  )
}

function expectSameWallSpans(before: RoofGeometry, after: RoofGeometry): void {
  const expected = wallSpansByEdge(before)
  const actual = wallSpansByEdge(after)
  expect([...actual.keys()].sort()).toEqual([...expected.keys()].sort())
  for (const [edgeId, spans] of expected) {
    const actualSpans = actual.get(edgeId) ?? []
    expect(isSamePointSet(actualSpans, spans), `pieces of the wall on ${edgeId}`).toBe(true)
  }
}

function expectSameGeometryMoved(
  before: RoofGeometry,
  after: RoofGeometry,
  move: (point: Point) => Point,
): void {
  expectSameFootprintMoved(before.footprint, after.footprint, move)
  const actualGroups = planPointGroups(after)
  for (const [group, points] of Object.entries(planPointGroups(before))) {
    const moved = points.map((point) => ({ ...point, ...move(point) }))
    expect(isSamePointSet(actualGroups[group] ?? [], moved), `plan points of ${group}`).toBe(true)
  }
  expectSameWallSpans(before, after)
  const expectedHeights = sortedLooseHeights(before)
  const actualHeights = sortedLooseHeights(after)
  expect(actualHeights).toHaveLength(expectedHeights.length)
  for (const [index, height] of expectedHeights.entries()) {
    expect(Math.abs((actualHeights[index] ?? NaN) - height)).toBeLessThanOrEqual(
      HEIGHT_TOLERANCE_MM,
    )
  }
  expect(shapeOf(after)).toEqual(shapeOf(before))
}

describe.each([
  { label: 'plain roofs', arbitrary: roofArbitrary },
  { label: 'roofs with a near-straight eave corner', arbitrary: nearStraightEaveRoofArbitrary },
  { label: 'roofs with several near-straight eave corners', arbitrary: multiBentEaveRoofArbitrary },
])('deriveRoofGeometry over random $label', ({ arbitrary }) => {
  const options = { numRuns: RUNS, seed: SEED }

  it(
    'moves every plan point with the corners when the corners move by a whole-millimeter vector',
    () => {
      const shift = fc.record({
        x: fc.integer({ min: -MAX_SHIFT_MM, max: MAX_SHIFT_MM }),
        y: fc.integer({ min: -MAX_SHIFT_MM, max: MAX_SHIFT_MM }),
      })

      fc.assert(
        fc.property(arbitrary, shift, (roof, delta) => {
          const move = (point: Point): Point => translatePoint(point, delta)

          expectSameGeometryMoved(
            deriveRoofGeometry(roof, FLOOR),
            deriveRoofGeometry(withCornersMoved(roof, move), FLOOR),
            move,
          )
        }),
        options,
      )
    },
    SLOW_PROPERTY_TIMEOUT_MS,
  )

  it(
    'turns every plan point with the corners when the corners turn about the origin',
    () => {
      fc.assert(
        fc.property(
          arbitrary,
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
    },
    SLOW_PROPERTY_TIMEOUT_MS,
  )
})
