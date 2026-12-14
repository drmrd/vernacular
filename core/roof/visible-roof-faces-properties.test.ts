import fc from 'fast-check'
import { describe, expect, it } from 'vitest'
import { rotatePoint, translatePoint } from '../geometry/point'
import type { Point, Project } from '../model/types'
import {
  insideSolid,
  joinedBodiesArbitrary,
  pointInConvexPolygon,
  type PointSample,
  pointSamplesArbitrary,
} from './joined-roof-arbitraries-test-support'
import { placedRoofBodies, type PlacedRoofBody } from './placed-roof-bodies'
import { SLOW_PROPERTY_TIMEOUT_MS } from './roof-arbitraries-test-support'
import { eavePlaneHeightAt, eavePlanes } from './roof-body'
import { roofFaces, type RoofFace } from './roof-faces'
import { isSamePointSet, planArea } from './roof-samples-test-support'
import { liesWithin } from './visible-roof-faces-test-support'
import { visibleRoofFaces } from './visible-roof-faces'

const RUNS = 100
const POINT_CHECK_SEED = 2026121401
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

interface FaceCheck {
  body: PlacedRoofBody
  others: readonly PlacedRoofBody[]
  face: RoofFace
  pieces: readonly RoofFace[]
}

/** Expects each sampled point of the face to be in a piece exactly when no other solid holds it. */
function expectPiecesMatchSolids(check: FaceCheck, samples: readonly PointSample[]): void {
  const { body, others, face, pieces } = check
  const plane = eavePlanes(body.body.roof).find(({ edgeId }) => edgeId === face.edgeId)
  if (plane === undefined) throw new Error(`no eave plane ${face.edgeId}`)
  for (const sample of samples) {
    const point = pointInConvexPolygon(face.corners, sample)
    const height = body.elevation + eavePlaneHeightAt(body.body, plane, point)
    if (answerChangesNearby(point, height, others)) continue
    const visible = pieces.some(({ corners }) => liesWithin(point, corners))
    expect(
      visible,
      `${face.roofId} ${face.edgeId} at ${point.x}, ${point.y}, height ${height}`,
    ).toBe(!insideAnyOther(point, height, others))
  }
}

function expectBodyMatchesSolids(
  body: PlacedRoofBody,
  placed: readonly PlacedRoofBody[],
  samples: readonly PointSample[],
): void {
  const others = placed.filter((candidate) => candidate !== body)
  const visible = visibleRoofFaces(body, others)
  for (const face of roofFaces(body.body)) {
    const pieces = visible.filter(({ edgeId }) => edgeId === face.edgeId)
    expectPiecesMatchSolids({ body, others, face, pieces }, samples)
  }
}

describe('visibleRoofFaces over random bodies that overlap', () => {
  it(
    'puts a point of a face in a visible piece exactly when no other body holds it in its solid',
    () => {
      fc.assert(
        fc.property(joinedBodiesArbitrary, pointSamplesArbitrary, (project, samples) => {
          const placed = placedRoofBodies(project)
          for (const body of placed) expectBodyMatchesSolids(body, placed, samples)
        }),
        { numRuns: RUNS, seed: POINT_CHECK_SEED },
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
  return placed.flatMap((body) =>
    visibleRoofFaces(
      body,
      placed.filter((candidate) => candidate !== body),
    ),
  )
}

function piecesByEdge(faces: readonly RoofFace[]): Map<string, RoofFace[]> {
  const byEdge = new Map<string, RoofFace[]>()
  for (const face of faces) {
    const key = `${face.roofId}:${face.edgeId}`
    byEdge.set(key, [...(byEdge.get(key) ?? []), face])
  }
  return byEdge
}

function summedArea(pieces: readonly RoofFace[]): number {
  return pieces.reduce((sum, { corners }) => sum + planArea(corners), 0)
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
    const area = summedArea(pieces)
    expect(Math.abs(summedArea(movedPieces) - area), `area of ${key}`).toBeLessThanOrEqual(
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
