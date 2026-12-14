import { subtractConvexPolygon } from '../geometry/convex-subtract'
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

/** The pieces of one face left after every hidden region is removed, heights on its own plane. */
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
      height: eavePlaneHeightAt(placed.body, plane, point),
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
