import { pointInPolygon } from '../geometry/polygon'
import { dot } from '../geometry/vector'
import type { Point } from '../model/types'
import type { PlacedRoofBody } from './placed-roof-bodies'
import { eavePlanes, roofFootprint } from './roof-body'
import { eaveHeightPlane, type HeightPlane } from './roof-hidden-regions'

/** One body's footprint and the world planes of its eave edges, derived once for sampling. */
export interface BodySurfaces {
  order: number
  footprint: Point[]
  planes: HeightPlane[]
}

/** The surface of one body over a plan point: its lowest eave plane there. */
export interface SampledSurface {
  plane: HeightPlane
  order: number
}

export function bodySurfacesOf(placed: PlacedRoofBody): BodySurfaces {
  return {
    order: placed.order,
    footprint: roofFootprint(placed.body.roof),
    planes: eavePlanes(placed.body.roof).map((plane) => eaveHeightPlane(placed, plane)),
  }
}

export function heightPlaneAt(plane: HeightPlane, point: Point): number {
  return plane.base + dot(point, plane.gradient)
}

function surfaceAt(body: BodySurfaces, point: Point): SampledSurface[] {
  if (!pointInPolygon(point, body.footprint)) return []
  const plane = body.planes.reduce((lowest, next) =>
    heightPlaneAt(next, point) < heightPlaneAt(lowest, point) ? next : lowest,
  )
  return [{ plane, order: body.order }]
}

/** The highest body surface over the plan point, or undefined where no body is. */
export function highestSurfaceAt(
  bodies: readonly BodySurfaces[],
  point: Point,
): SampledSurface | undefined {
  const surfaces = bodies.flatMap((body) => surfaceAt(body, point))
  return surfaces.reduce<SampledSurface | undefined>(
    (highest, next) =>
      highest === undefined ||
      heightPlaneAt(next.plane, point) > heightPlaneAt(highest.plane, point)
        ? next
        : highest,
    undefined,
  )
}
