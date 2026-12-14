import { subtractConvexPolygon } from '../geometry/convex-subtract'
import { distance } from '../geometry/point'
import { DERIVED_COORDINATE_GRID_MM } from '../geometry/tolerance'
import type { Point } from '../model/types'
import type { PlacedRoofBody } from './placed-roof-bodies'
import { eavePlaneHeightAt, eavePlanes, type EavePlane } from './roof-body'
import { roofFaces, type RoofFace } from './roof-faces'
import { eaveHeightPlane, hiddenRegions } from './roof-hidden-regions'

/** The parts of the face's plane that lie inside any of the other bodies. */
function hiddenRegionsOfPlane(
  placed: PlacedRoofBody,
  plane: EavePlane,
  others: readonly PlacedRoofBody[],
): Point[][] {
  const surface = { plane: eaveHeightPlane(placed, plane), order: placed.order }
  return others.flatMap((other) => hiddenRegions(surface, other))
}

/**
 * The height `roofFaces` gave the face corner at the point, so a joined corner keeps its one
 * height; a new corner made by the cut takes its height from the face's own plane.
 */
function cornerHeight(
  placed: PlacedRoofBody,
  { face, plane }: { face: RoofFace; plane: EavePlane },
  point: Point,
): number {
  const faceCorner = face.corners.find(
    (corner) => distance(corner, point) <= DERIVED_COORDINATE_GRID_MM,
  )
  return faceCorner?.height ?? eavePlaneHeightAt(placed.body, plane, point)
}

/** The pieces of one face left after every hidden region is removed, new corners on its plane. */
function visiblePieces(
  placed: PlacedRoofBody,
  { face, plane }: { face: RoofFace; plane: EavePlane },
  others: readonly PlacedRoofBody[],
): RoofFace[] {
  const regions = hiddenRegionsOfPlane(placed, plane, others)
  const pieces = regions.reduce<Point[][]>(
    (remaining, region) => remaining.flatMap((piece) => subtractConvexPolygon(piece, region)),
    [face.corners],
  )
  return pieces.map((piece) => ({
    ...face,
    corners: piece.map((point) => ({
      x: point.x,
      y: point.y,
      height: cornerHeight(placed, { face, plane }, point),
    })),
  }))
}

/** The faces of the body with the parts inside any other body removed, as convex faces. */
export function visibleRoofFaces(
  placed: PlacedRoofBody,
  others: readonly PlacedRoofBody[],
): RoofFace[] {
  const faces = roofFaces(placed.body)
  return eavePlanes(placed.body.roof).flatMap((plane) =>
    faces
      .filter((face) => face.edgeId === plane.edgeId)
      .flatMap((face) => visiblePieces(placed, { face, plane }, others)),
  )
}
