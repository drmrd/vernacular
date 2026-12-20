import {
  clipConvexPolygon,
  clipToHalfPlanes,
  halfPlaneLeftOf,
  signedDistance,
} from '../geometry/convex-clip'
import type { HalfPlane } from '../geometry/convex-clip'
import {
  ANGLE_TOLERANCE_RAD,
  COINCIDENT_GRADIENT_TOLERANCE,
  LENGTH_TOLERANCE_MM,
} from '../geometry/tolerance'
import { dot, subtract, unit } from '../geometry/vector'
import type { Point } from '../model/types'
import {
  nextEdge,
  outsetHalfPlane,
  roofBodyPlanes,
  roofFootprint,
  SUPPORTED_SQUARE,
  type RoofBodyPlane,
  type RoofBody,
} from './roof-body'

interface BodyPlane {
  body: RoofBody
  plane: RoofBodyPlane
}

function beyondEdgeHalfPlane(body: RoofBody, edgeId: string): HalfPlane | undefined {
  const { roof } = body
  const index = roof.outline.findIndex((edge) => edge.id === edgeId)
  const edge = roof.outline[index]
  return edge && halfPlaneLeftOf(nextEdge(roof, index, edge).start, edge.start)
}

export interface EdgeBand {
  /** The side of the edge's line that faces away from the roof. */
  beyond: HalfPlane
  /** The footprint of the body with the limit of the edge left out, cut to beyond the edge's line. */
  band: Point[]
}

/** The band beyond one edge of the body, or nothing when the body lacks the edge. */
export function bandBeyondEdge(body: RoofBody, edgeId: string): EdgeBand | undefined {
  const { roof } = body
  const beyond = beyondEdgeHalfPlane(body, edgeId)
  if (!beyond) return undefined
  const otherLimits = roof.outline.flatMap((edge, index) =>
    edge.id === edgeId ? [] : [outsetHalfPlane(roof, edge, index)],
  )
  return { beyond, band: clipToHalfPlanes([...SUPPORTED_SQUARE], [...otherLimits, beyond]) }
}

function planeSlope(plane: RoofBodyPlane): Point {
  return { x: plane.inward.x * plane.pitch, y: plane.inward.y * plane.pitch }
}

function planeConstant({ body, plane }: BodyPlane): number {
  return body.plateHeight + plane.rise - dot(plane.origin, planeSlope(plane))
}

/** The part of the area where the first plane is above the second; none for parallel planes unless the first is higher. */
function whereAbove(region: Point[], above: BodyPlane, below: BodyPlane): Point[] {
  const normal = subtract(planeSlope(above.plane), planeSlope(below.plane))
  const offset = planeConstant(below) - planeConstant(above)
  if (Math.hypot(normal.x, normal.y) < COINCIDENT_GRADIENT_TOLERANCE) {
    return -offset > LENGTH_TOLERANCE_MM ? region : []
  }
  return clipConvexPolygon(region, { normal, offset })
}

function standingAbovePlane(band: Point[], body: RoofBody, otherPlane: BodyPlane): Point[] {
  return roofBodyPlanes(body.roof).reduce(
    (region, plane) => whereAbove(region, { body, plane }, otherPlane),
    band,
  )
}

interface Span {
  near: number
  far: number
}

/** The farthest end of the spans that carry the reach on by straddling it; a span that only touches it does not. */
function extendedReach(spans: readonly Span[], reach: number): number {
  const straddling = spans.filter(
    (span) => span.near < reach - LENGTH_TOLERANCE_MM && span.far > reach,
  )
  const farthest = Math.max(reach, ...straddling.map((span) => span.far))
  return farthest > reach ? extendedReach(spans, farthest) : reach
}

/** The farthest end of the spans that begin at the line of the edge and the spans that straddle on from them. */
function reachOfJoinedSpans(spans: readonly Span[]): number {
  const rooted = spans.filter((span) => span.near <= LENGTH_TOLERANCE_MM)
  return extendedReach(spans, Math.max(0, ...rooted.map((span) => span.far)))
}

function spanBeyond(corners: readonly Point[], beyond: HalfPlane): Span[] {
  const distances = corners.map((corner) => signedDistance(corner, beyond))
  return distances.length === 0
    ? []
    : [{ near: Math.min(...distances), far: Math.max(...distances) }]
}

/** How far beyond the edge the body stands above the given planes of the other roof. */
function distanceAbovePlanes(
  body: RoofBody,
  { beyond, band }: EdgeBand,
  other: { body: RoofBody; planes: readonly RoofBodyPlane[] },
): number {
  const bandOverRoof = roofFootprint(other.body.roof, band)
  const spans = other.planes.flatMap((plane) =>
    spanBeyond(standingAbovePlane(bandOverRoof, body, { body: other.body, plane }), beyond),
  )
  return reachOfJoinedSpans(spans)
}

/**
 * How far, in millimeters beyond the line of the edge, the body stands above the other roof in one
 * unbroken stretch from that line, or 0 when it stands above no part of it there. The stretch ends
 * where the parts of the body above each plane of the other roof only touch. Both bodies stand on one floor.
 */
export function runOnDistance(body: RoofBody, edgeId: string, other: RoofBody): number {
  const edgeBand = bandBeyondEdge(body, edgeId)
  if (!edgeBand) return 0
  return distanceAbovePlanes(body, edgeBand, { body: other, planes: roofBodyPlanes(other.roof) })
}

/** As `runOnDistance`, against only the planes of the other roof that rise away from the edge. */
export function runOnDistanceUpFacingSlopes(
  body: RoofBody,
  edgeId: string,
  other: RoofBody,
): number {
  const edgeBand = bandBeyondEdge(body, edgeId)
  if (!edgeBand) return 0
  const outward = unit(edgeBand.beyond.normal)
  const planes = roofBodyPlanes(other.roof).filter(
    (plane) => dot(plane.inward, outward) > ANGLE_TOLERANCE_RAD,
  )
  return distanceAbovePlanes(body, edgeBand, { body: other, planes })
}
