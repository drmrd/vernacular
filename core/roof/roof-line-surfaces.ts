import { pointInPolygon } from '../geometry/polygon'
import { LENGTH_TOLERANCE_MM } from '../geometry/tolerance'
import { dot } from '../geometry/vector'
import type { Point } from '../model/types'
import type { PlacedRoofBody } from './placed-roof-bodies'
import { roofBodyPlanes, roofFootprint, type RoofPoint } from './roof-body'
import { eaveHeightPlane, type HeightPlane } from './roof-hidden-regions'
import { regionsHiddenFrom } from './shared-gable-line'

/** One body's footprint and the world planes of its surface, derived once for sampling. */
export interface BodySurfaces {
  placed: PlacedRoofBody
  footprint: Point[]
  planes: HeightPlane[]
}

/** The surface of one body over a plan point: its lowest plane there. */
export interface SampledSurface {
  plane: HeightPlane
  order: number
}

export function bodySurfacesOf(placed: PlacedRoofBody): BodySurfaces {
  return {
    placed,
    footprint: roofFootprint(placed.body.roof),
    planes: roofBodyPlanes(placed.body.roof).map((plane) => eaveHeightPlane(placed, plane)),
  }
}

function heightPlaneAt(plane: HeightPlane, point: Point): number {
  return plane.base + dot(point, plane.gradient)
}

function surfaceAt(body: BodySurfaces, point: Point): SampledSurface[] {
  if (!pointInPolygon(point, body.footprint)) return []
  const plane = body.planes.reduce((lowest, next) =>
    heightPlaneAt(next, point) < heightPlaneAt(lowest, point) ? next : lowest,
  )
  return [{ plane, order: body.placed.order }]
}

/**
 * How far a plane may miss an edge end and still hold it. The hidden regions end a shared surface
 * where the gap between the two planes is exactly the length tolerance, so an edge on that border
 * sits one tolerance off the other plane; without the slack, rounding decides whether it holds.
 */
const HOLDS_EDGE_LIMIT_MM = 2 * LENGTH_TOLERANCE_MM

/** Whether the plane passes through both ends of the edge, its ends given in world heights. */
function holdsEdge(plane: HeightPlane, worldEdge: readonly [RoofPoint, RoofPoint]): boolean {
  return worldEdge.every(
    (end) => Math.abs(heightPlaneAt(plane, end) - end.height) <= HOLDS_EDGE_LIMIT_MM,
  )
}

/** The surface of the body over the point, unless another body hides it there (section 6.2). */
function visibleSurfaceAt(
  body: BodySurfaces,
  bodies: readonly BodySurfaces[],
  point: Point,
): SampledSurface[] {
  const others = bodies.filter((other) => other !== body)
  return surfaceAt(body, point).filter(({ plane }) =>
    others
      .flatMap((other) => regionsHiddenFrom(body.placed, plane, other.placed))
      .every((region) => !pointInPolygon(point, region)),
  )
}

/**
 * The highest surface at the plan point that holds the edge and is visible there, or undefined
 * where none does: the edge is then a step on that side.
 */
export function visibleSurfaceHolding(
  bodies: readonly BodySurfaces[],
  worldEdge: readonly [RoofPoint, RoofPoint],
  point: Point,
): SampledSurface | undefined {
  const surfaces = bodies
    .flatMap((body) => visibleSurfaceAt(body, bodies, point))
    .filter((surface) => holdsEdge(surface.plane, worldEdge))
  return surfaces.reduce<SampledSurface | undefined>(
    (highest, next) =>
      highest === undefined ||
      heightPlaneAt(next.plane, point) > heightPlaneAt(highest.plane, point)
        ? next
        : highest,
    undefined,
  )
}
