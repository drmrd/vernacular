import { clipConvexPolygon, type HalfPlane } from '../geometry/convex-clip'
import { dot, subtract } from '../geometry/vector'
import type { Point } from '../model/types'
import {
  type EavePlane,
  eavePlaneHeightAt,
  eavePlanes,
  type RoofBody,
  type RoofPoint,
  roofFootprint,
} from './roof-body'

export interface RoofFace {
  roofId: string
  edgeId: string
  corners: RoofPoint[]
}

/** The plan points where `plane` is at most as high as `other`. */
function halfPlaneBelow(plane: EavePlane, other: EavePlane): HalfPlane {
  return {
    normal: subtract(other.inward, plane.inward),
    offset: dot(other.origin, other.inward) - dot(plane.origin, plane.inward),
  }
}

/** The part of the footprint where `plane` is the lowest of `planes`. */
function lowestRegion(planes: EavePlane[], plane: EavePlane, footprint: Point[]): Point[] {
  return planes
    .filter((other) => other !== plane)
    .reduce((clipped, other) => clipConvexPolygon(clipped, halfPlaneBelow(plane, other)), footprint)
}

/** One face for each eave edge, in outline order, counterclockwise; an empty face is left out. */
export function roofFaces(body: RoofBody): RoofFace[] {
  const planes = eavePlanes(body.roof)
  const footprint = roofFootprint(body.roof)
  return planes.flatMap((plane) => {
    const region = lowestRegion(planes, plane, footprint)
    if (region.length === 0) return []
    const corners = region.map((point) => ({
      ...point,
      height: eavePlaneHeightAt(body, plane, point),
    }))
    return [{ roofId: body.roof.id, edgeId: plane.edgeId, corners }]
  })
}
