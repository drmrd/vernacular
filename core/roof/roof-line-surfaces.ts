import {
  expandBounds,
  planBoundsContain,
  planBoundsOf,
  type PlanBounds,
} from '../geometry/plan-bounds'
import { pointInPolygon } from '../geometry/polygon'
import { LENGTH_TOLERANCE_MM } from '../geometry/tolerance'
import { dot } from '../geometry/vector'
import type { Point } from '../model/types'
import { getOrCreate } from '../topology/get-or-create'
import type { PlacedRoofBody } from './placed-roof-bodies'
import { roofBodyPlanes, roofFootprint, type RoofPoint } from './roof-body'
import { eaveHeightPlane, type HeightPlane } from './roof-hidden-regions'
import { regionsHiddenFrom } from './shared-gable-line'

/** One body's footprint and the world planes of its surface, derived once for sampling. */
export interface BodySurfaces {
  placed: PlacedRoofBody
  footprint: Point[]
  /** The box that holds every point the body can hide; null for a body too thin to have one. */
  reach: PlanBounds | null
  planes: HeightPlane[]
  /** The regions where another body hides a plane of this one, derived on the first call. */
  regionsHiddenBy: (other: PlacedRoofBody, plane: HeightPlane) => Point[][]
}

/** The surface of one body over a plan point: its lowest plane there. */
export interface SampledSurface {
  plane: HeightPlane
  order: number
}

function hiddenRegionsDerivedOnce(placed: PlacedRoofBody): BodySurfaces['regionsHiddenBy'] {
  const regionsByPlane = new WeakMap<HeightPlane, WeakMap<PlacedRoofBody, Point[][]>>()
  return (other, plane) =>
    getOrCreate(
      getOrCreate(regionsByPlane, plane, () => new WeakMap()),
      other,
      () => regionsHiddenFrom(placed, plane, other),
    )
}

export function bodySurfacesOf(placed: PlacedRoofBody): BodySurfaces {
  const footprint = roofFootprint(placed.body.roof)
  const bounds = planBoundsOf(footprint)
  return {
    placed,
    footprint,
    reach: bounds && expandBounds(bounds, LENGTH_TOLERANCE_MM),
    planes: roofBodyPlanes(placed.body.roof).map((plane) => eaveHeightPlane(placed, plane)),
    regionsHiddenBy: hiddenRegionsDerivedOnce(placed),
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

/** Whether the other body hides the plane of the body at the point (section 6.2). */
function hides(
  other: BodySurfaces,
  { body, plane }: { body: BodySurfaces; plane: HeightPlane },
  point: Point,
): boolean {
  return (
    other.reach !== null &&
    planBoundsContain(other.reach, { min: point, max: point }) &&
    body.regionsHiddenBy(other.placed, plane).some((region) => pointInPolygon(point, region))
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
    .flatMap((body) => surfaceAt(body, point).map((surface) => ({ ...surface, body })))
    .filter((surface) => holdsEdge(surface.plane, worldEdge))
    .filter(
      (surface) => !bodies.some((other) => other !== surface.body && hides(other, surface, point)),
    )
  return surfaces.reduce<SampledSurface | undefined>(
    (highest, next) =>
      highest === undefined ||
      heightPlaneAt(next.plane, point) > heightPlaneAt(highest.plane, point)
        ? next
        : highest,
    undefined,
  )
}
