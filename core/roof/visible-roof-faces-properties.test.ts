import fc from 'fast-check'
import { describe, expect, it } from 'vitest'
import { rotatePoint, translatePoint } from '../geometry/point'
import type { Point, Project } from '../model/types'
import {
  insideSolid,
  joinedBodiesArbitrary,
  joinedTwoPlaneBodiesArbitrary,
  type PointSample,
  pointSamplesArbitrary,
  samplePointInConvexPolygon,
} from './joined-roof-arbitraries-test-support'
import { placedRoofBodies, type PlacedRoofBody } from './placed-roof-bodies'
import { SLOW_PROPERTY_TIMEOUT_MS } from './roof-arbitraries-test-support'
import { eavePlaneHeightAt, roofBodyPlanes } from './roof-body'
import { roofFaces, type RoofFace } from './roof-faces'
import { isSamePointSet } from './roof-samples-test-support'
import { liesWithin, othersOf, piecesArea } from './visible-roof-faces-test-support'
import { visibleRoofFaces } from './visible-roof-faces'

const RUNS = 100
const POINT_CHECK_SEED = 2026121401
const TWO_PLANE_POINT_CHECK_SEED = 2026121901
const MOTION_SEED = 2026121402
const MAX_SHIFT_MM = 50000
const AREA_RELATIVE_TOLERANCE = 1e-6
const NEARBY_MM = 1
const NEARBY_STEPS = [-NEARBY_MM, 0, NEARBY_MM]
const ORIGIN: Point = { x: 0, y: 0 }

function insideAnyOther(point: Point, height: number, others: readonly PlacedRoofBody[]): boolean {
  return others.some((other) => insideSolid(point, height, other))
}

/** Whether the answer of the point test differs somewhere within 1 mm of the point. */
function answerChangesNearby(
  point: Point,
  height: number,
  others: readonly PlacedRoofBody[],
): boolean {
  const answer = insideAnyOther(point, height, others)
  return NEARBY_STEPS.some((dx) =>
    NEARBY_STEPS.some((dy) =>
      NEARBY_STEPS.some(
        (dz) =>
          insideAnyOther({ x: point.x + dx, y: point.y + dy }, height + dz, others) !== answer,
      ),
    ),
  )
}

interface PlaneKey {
  edgeId?: string | undefined
  tier?: number | undefined
}

/** Whether both lie on one plane of a body: the same edge, and the same side of its break. */
function isOnSamePlane(first: PlaneKey, second: PlaneKey): boolean {
  return first.edgeId === second.edgeId && first.tier === second.tier
}

function faceName({ roofId, edgeId, tier }: RoofFace): string {
  return `${roofId} ${edgeId} ${tier === undefined ? 'lower' : 'upper'}`
}

interface FaceCheck {
  body: PlacedRoofBody
  others: readonly PlacedRoofBody[]
  face: RoofFace
  pieces: readonly RoofFace[]
}

/** Expects each sampled point of the face to be in a piece exactly when no other solid holds it. */
function expectPiecesMatchSolids(check: FaceCheck, samples: readonly PointSample[]): void {
  const { body, others, face, pieces } = check
  const plane = roofBodyPlanes(body.body.roof).find((candidate) => isOnSamePlane(candidate, face))
  if (plane === undefined) throw new Error(`no plane for ${faceName(face)}`)
  for (const sample of samples) {
    const point = samplePointInConvexPolygon(face.corners, sample)
    const height = body.elevation + eavePlaneHeightAt(body.body, plane, point)
    if (answerChangesNearby(point, height, others)) continue
    const visible = pieces.some(({ corners }) => liesWithin(point, corners))
    expect(visible, `${faceName(face)} at ${point.x}, ${point.y}, height ${height}`).toBe(
      !insideAnyOther(point, height, others),
    )
  }
}

function expectBodyMatchesSolids(
  body: PlacedRoofBody,
  placed: readonly PlacedRoofBody[],
  samples: readonly PointSample[],
): void {
  const others = othersOf(placed, body)
  const visible = visibleRoofFaces(body, others)
  for (const face of roofFaces(body.body)) {
    const pieces = visible.filter((piece) => isOnSamePlane(piece, face))
    expectPiecesMatchSolids({ body, others, face, pieces }, samples)
  }
}

describe('visibleRoofFaces over random bodies that overlap', () => {
  it.each([
    { roofs: 'one-plane roofs', bodies: joinedBodiesArbitrary, seed: POINT_CHECK_SEED },
    {
      roofs: 'roofs with and without a break',
      bodies: joinedTwoPlaneBodiesArbitrary,
      seed: TWO_PLANE_POINT_CHECK_SEED,
    },
  ])(
    'puts a point of a face in a visible piece exactly when no other body holds it in its solid, for $roofs',
    ({ bodies, seed }) => {
      fc.assert(
        fc.property(bodies, pointSamplesArbitrary, (project, samples) => {
          const placed = placedRoofBodies(project)
          for (const body of placed) expectBodyMatchesSolids(body, placed, samples)
        }),
        { numRuns: RUNS, seed },
      )
    },
    SLOW_PROPERTY_TIMEOUT_MS,
  )
})

type Move = (point: Point) => Point

function projectMoved(project: Pick<Project, 'floors'>, move: Move): Pick<Project, 'floors'> {
  return {
    floors: project.floors.map((floor) => ({
      ...floor,
      roofs: (floor.roofs ?? []).map((roof) => ({
        ...roof,
        outline: roof.outline.map((edge) => ({ ...edge, start: move(edge.start) })),
      })),
    })),
  }
}

function visibleFacesOfAll(project: Pick<Project, 'floors'>): RoofFace[] {
  const placed = placedRoofBodies(project)
  return placed.flatMap((body) => visibleRoofFaces(body, othersOf(placed, body)))
}

function piecesByEdge(faces: readonly RoofFace[]): Map<string, RoofFace[]> {
  const byEdge = new Map<string, RoofFace[]>()
  for (const face of faces) {
    const key = `${face.roofId}:${face.edgeId}`
    byEdge.set(key, [...(byEdge.get(key) ?? []), face])
  }
  return byEdge
}

/** Expects the same pieces after the move, compared by area and corner set for each edge id. */
function expectSamePiecesMoved(
  before: readonly RoofFace[],
  after: readonly RoofFace[],
  move: Move,
): void {
  const expected = piecesByEdge(before)
  const actual = piecesByEdge(after)
  expect([...actual.keys()].sort()).toEqual([...expected.keys()].sort())
  for (const [key, pieces] of expected) {
    const movedPieces = actual.get(key) ?? []
    const area = piecesArea(pieces)
    expect(Math.abs(piecesArea(movedPieces) - area), `area of ${key}`).toBeLessThanOrEqual(
      area * AREA_RELATIVE_TOLERANCE,
    )
    const corners = pieces.flatMap((piece) => piece.corners.map((c) => ({ ...c, ...move(c) })))
    expect(
      isSamePointSet(
        movedPieces.flatMap((piece) => piece.corners),
        corners,
      ),
      `corners of ${key}`,
    ).toBe(true)
  }
}

describe('visibleRoofFaces over random bodies that move together', () => {
  const options = { numRuns: RUNS, seed: MOTION_SEED }

  it(
    'moves every piece corner with the bodies and changes no height when they move by a whole-millimeter vector',
    () => {
      const shift = fc.record({
        x: fc.integer({ min: -MAX_SHIFT_MM, max: MAX_SHIFT_MM }),
        y: fc.integer({ min: -MAX_SHIFT_MM, max: MAX_SHIFT_MM }),
      })

      fc.assert(
        fc.property(joinedBodiesArbitrary, shift, (project, delta) => {
          const move: Move = (point) => translatePoint(point, delta)

          expectSamePiecesMoved(
            visibleFacesOfAll(project),
            visibleFacesOfAll(projectMoved(project, move)),
            move,
          )
        }),
        options,
      )
    },
    SLOW_PROPERTY_TIMEOUT_MS,
  )

  it(
    'turns every piece corner with the bodies and changes no height when they turn about the origin',
    () => {
      fc.assert(
        fc.property(
          joinedBodiesArbitrary,
          fc.double({ min: 0, max: 2 * Math.PI, noNaN: true }),
          (project, angle) => {
            const move: Move = (point) => rotatePoint(point, ORIGIN, angle)

            expectSamePiecesMoved(
              visibleFacesOfAll(project),
              visibleFacesOfAll(projectMoved(project, move)),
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
