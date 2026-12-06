import { distance } from '../geometry/point'
import { LENGTH_TOLERANCE_MM } from '../geometry/tolerance'
import type { Roof } from '../model/roof'
import type { Point } from '../model/types'
import { eavePlaneHeightAt, eavePlanes, roofBody, type RoofPoint } from './roof-body'
import { roofFaces, type RoofFace } from './roof-faces'

/** Corner snapping in `roofFaces` leaves corners a few thousandths off exact; closer counts as touching. */
export const SNAPPED_CORNER_TOLERANCE_MM = 0.01

const FLOOR = { defaultCeilingHeight: 2438 }

export function facesOf(roof: Roof): RoofFace[] {
  return roofFaces(roofBody(roof, FLOOR))
}

export function distanceToSegment(point: Point, from: Point, to: Point): number {
  const run = { x: to.x - from.x, y: to.y - from.y }
  const along =
    ((point.x - from.x) * run.x + (point.y - from.y) * run.y) / (run.x ** 2 + run.y ** 2)
  const clamped = Math.min(1, Math.max(0, along))
  return distance(point, { x: from.x + clamped * run.x, y: from.y + clamped * run.y })
}

/** True when `point` lies within the snapped-corner tolerance of any edge of the face. */
export function liesOnBoundary(point: Point, face: RoofFace): boolean {
  return face.corners.some(
    (corner, index) =>
      distanceToSegment(point, corner, face.corners[(index + 1) % face.corners.length] ?? corner) <=
      SNAPPED_CORNER_TOLERANCE_MM,
  )
}

/** The corners of each face that sit farther than the length tolerance from that face's own eave plane. */
export function cornersOffOwnPlane(roof: Roof) {
  const body = roofBody(roof, FLOOR)
  const planes = eavePlanes(roof)

  return roofFaces(body).flatMap((face) => {
    const plane = planes.find(({ edgeId }) => edgeId === face.edgeId)
    if (plane === undefined) return [{ face: face.edgeId, corner: face.corners[0], offBy: NaN }]
    return face.corners.flatMap((corner) => {
      const offBy = Math.abs(corner.height - eavePlaneHeightAt(body, plane, corner))
      return offBy > LENGTH_TOLERANCE_MM ? [{ face: face.edgeId, corner, offBy }] : []
    })
  })
}

function distanceInSpace(first: RoofPoint, second: RoofPoint): number {
  return Math.hypot(first.x - second.x, first.y - second.y, first.height - second.height)
}

function hasCornerAt(point: RoofPoint, face: RoofFace): boolean {
  return face.corners.some((corner) => distanceInSpace(point, corner) <= LENGTH_TOLERANCE_MM)
}

/** The corners of one face that sit on another face's boundary but are not a corner of it. */
export function cornersMissingFromNeighbors(roof: Roof) {
  const faces = facesOf(roof)

  return faces.flatMap((face) =>
    face.corners.flatMap((corner) =>
      faces
        .filter((other) => other !== face && liesOnBoundary(corner, other))
        .filter((other) => !hasCornerAt(corner, other))
        .map((other) => ({ face: face.edgeId, corner, missingFrom: other.edgeId })),
    ),
  )
}
