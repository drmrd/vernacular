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

/** One face for each eave edge, in outline order, counterclockwise; an empty face is left out. */
export function roofFaces(body: RoofBody): RoofFace[] {
  const planes = eavePlanes(body.roof)
  return planes.flatMap((plane) => {
    const outline = planes
      .filter((other) => other !== plane)
      .reduce<
        Point[]
      >((clipped, other) => clipConvexPolygon(clipped, halfPlaneBelow(plane, other)), roofFootprint(body.roof))
    if (outline.length === 0) return []
    const corners = outline.map((point) => ({
      ...point,
      height: eavePlaneHeightAt(body, plane, point),
    }))
    return [{ roofId: body.roof.id, edgeId: plane.edgeId, corners }]
  })
}
