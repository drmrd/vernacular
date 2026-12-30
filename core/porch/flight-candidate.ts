import { distance, midpoint, translatePoint } from '../geometry/point'
import { nearestPointOnSegment } from '../geometry/segment'
import { LENGTH_TOLERANCE_MM } from '../geometry/tolerance'
import { subtract } from '../geometry/vector'
import type { Porch } from '../model/porch'
import type { Point } from '../model/types'
import type { HouseSolid } from './house-solids'
import { newFlightPreview, newFlightRun, type NewFlightPreview } from './new-flight-preview'
import { solidInTheWayOnEdge, type NewFlightPlace } from './new-porch-steps'
import { freeOpenEdgeSegments, openEdgeAt } from './open-edge-at'
import type { PorchContext } from './porch-levels'
import { flightFoot, type PorchFlight, type PorchTread } from './porch-steps'

/** Where the user aims a new flight of porch steps. */
export interface FlightAim {
  /** Where the user points, in plan millimeters. */
  readonly point: Point
  /** The snap radius at that point, in millimeters. */
  readonly snapRadiusMm: number
  /** How far above the grade the point floats, in millimeters. 0 in the plan and on the ground. */
  readonly lift: number
}

/** The flight a view draws for a candidate, and how far above the grade it floats. */
export interface DrawnFlight {
  readonly derived: PorchFlight
  readonly span: readonly [Point, Point]
  readonly lift: number
}

/** A flight snapped to a place on an open edge, or one floating at the aim. */
export type FlightCandidate =
  | { readonly kind: 'snapped'; readonly place: NewFlightPlace; readonly preview: NewFlightPreview }
  | ({
      readonly kind: 'floating'
      /** What of the house keeps a flight off the edge within reach, which has room otherwise. */
      readonly blockedBy?: HouseSolid
    } & DrawnFlight)

/** The nearest point to `point` of the open edges with room for a flight. */
function nearestFreeEdgePoint(
  porch: Porch,
  point: Point,
  context: PorchContext,
): Point | undefined {
  return freeOpenEdgeSegments(porch, context)
    .map(([start, end]) => nearestPointOnSegment(point, start, end))
    .reduce<Point | undefined>(
      (best, candidate) =>
        best === undefined || distance(point, candidate) < distance(point, best) ? candidate : best,
      undefined,
    )
}

/** The middle of the outer edge of the lowest tread, or of the span for a flight with no tread. */
function footOf({ derived, span }: NewFlightPreview): Point {
  return flightFoot(derived) ?? midpoint(span[0], span[1])
}

/** The derived flight and span of the preview, every point moved by the offset. */
function movedBy(preview: NewFlightPreview, offset: Point): Omit<DrawnFlight, 'lift'> {
  const moved = (point: Point): Point => translatePoint(point, offset)
  const movedTread = ({ slab, ...tread }: PorchTread): PorchTread => ({
    ...tread,
    corners: tread.corners.map(moved),
    ...(slab && {
      slab: { ...slab, corners: slab.corners.map(moved), base: slab.base.map(moved) },
    }),
  })
  const treads = preview.derived.treads.map(movedTread)
  return {
    derived: { ...preview.derived, treads },
    span: [moved(preview.span[0]), moved(preview.span[1])],
  }
}

/** The preview at the nearest open edge with room, moved so its foot is at the aim point. */
function floatingFlight(
  porch: Porch,
  aim: FlightAim,
  context: PorchContext,
): DrawnFlight | undefined {
  const nearest = nearestFreeEdgePoint(porch, aim.point, context)
  const place = nearest && openEdgeAt(porch, nearest, LENGTH_TOLERANCE_MM, context)
  const preview = place && newFlightPreview(porch, place, context)
  if (preview === undefined) return undefined
  const offset = subtract(aim.point, footOf(preview))
  return { ...movedBy(preview, offset), lift: aim.lift }
}

/**
 * The flight snapped to the open edge within the aim's snap radius plus the run of a new flight,
 * when that edge has room; otherwise the flight of the nearest open edge with room, floating with
 * its foot at the aim. Room is what the solids of the context leave. Undefined when no open edge of
 * the porch has room for a flight.
 */
export function flightCandidate(
  porch: Porch,
  aim: FlightAim,
  context: PorchContext,
): FlightCandidate | undefined {
  const reach = aim.snapRadiusMm + newFlightRun(porch, context)
  const place = openEdgeAt(porch, aim.point, reach, context)
  const preview = place && newFlightPreview(porch, place, context)
  if (place && preview) return { kind: 'snapped', place, preview }
  const floating = floatingFlight(porch, aim, context)
  const blockedBy = place && solidInTheWayOnEdge(porch, place.edgeId, context)
  return floating && { kind: 'floating', ...floating, ...(blockedBy && { blockedBy }) }
}

/** The flight a view draws for a candidate of either kind. The lift of a snapped one is 0. */
export function candidateFlight(candidate: FlightCandidate): DrawnFlight {
  if (candidate.kind === 'floating') {
    const { derived, span, lift } = candidate
    return { derived, span, lift }
  }
  return { derived: candidate.preview.derived, span: candidate.preview.span, lift: 0 }
}
