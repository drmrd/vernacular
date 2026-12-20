import { nextOf } from '../geometry/convex-loop-rules'
import { distance } from '../geometry/point'
import { distanceToSegment, nearestPointOnSegment } from '../geometry/segment'
import { LENGTH_TOLERANCE_MM } from '../geometry/tolerance'
import type { PorchEdge, Porch } from '../model/porch'
import type { Point } from '../model/types'
import { hasRoomForNewFlight, type NewFlightPlace } from './new-porch-steps'
import { edgeEnd } from './porch-flight-span'
import { woundStoredPorch } from './porch-winding'

interface EdgeUnderPoint {
  readonly edge: PorchEdge
  readonly position: number
  readonly gap: number
  readonly hasRoom: boolean
}

function edgeUnderPoint(wound: Porch, edge: PorchEdge, point: Point): EdgeUnderPoint {
  const end = edgeEnd(wound.outline, edge)
  const nearest = nearestPointOnSegment(point, edge.start, end)
  return {
    edge,
    position: distance(edge.start, nearest),
    gap: distance(point, nearest),
    hasRoom: hasRoomForNewFlight(wound, edge),
  }
}

function attachedEdgeIsStrictlyNearer(wound: Porch, point: Point, foundGap: number): boolean {
  return wound.outline
    .filter((edge) => edge.kind === 'attached')
    .some(
      (edge) =>
        distanceToSegment(point, edge.start, edgeEnd(wound.outline, edge)) <
        foundGap - LENGTH_TOLERANCE_MM,
    )
}

/**
 * Whether `candidate` wins over `best`. The nearer edge wins. As near, the one with room for a
 * flight wins, and with room on both or neither, the one that ends at the shared corner. Edges
 * that share no corner go to the one whose id sorts first.
 */
function winsOver(
  outline: readonly PorchEdge[],
  candidate: EdgeUnderPoint,
  best: EdgeUnderPoint | undefined,
): boolean {
  if (best === undefined) return true
  if (Math.abs(candidate.gap - best.gap) > LENGTH_TOLERANCE_MM) return candidate.gap < best.gap
  if (candidate.hasRoom !== best.hasRoom) return candidate.hasRoom
  if (nextOf(outline, outline.indexOf(candidate.edge), candidate.edge) === best.edge) return true
  if (nextOf(outline, outline.indexOf(best.edge), best.edge) === candidate.edge) return false
  return candidate.edge.id < best.edge.id
}

/**
 * The open edge of the porch within `toleranceMm` of the point, and the point's distance from the
 * edge's start along the outline wound counterclockwise, whichever way the outline is stored. An
 * attached edge is never found, and an open edge is not found when an attached edge is strictly
 * nearer the point. The nearest open edge wins; on a tie, as at a corner two open edges share,
 * the edge with room for one more flight wins, else the edge that ends at the shared corner,
 * else the edge whose id sorts first.
 */
export function openEdgeAt(
  porch: Porch,
  point: Point,
  toleranceMm: number,
): NewFlightPlace | undefined {
  const wound = woundStoredPorch(porch)
  const { outline } = wound
  const found = outline
    .filter((edge) => edge.kind === 'open')
    .map((edge) => edgeUnderPoint(wound, edge, point))
    .filter(({ gap }) => gap <= toleranceMm)
    .reduce<EdgeUnderPoint | undefined>(
      (best, candidate) => (winsOver(outline, candidate, best) ? candidate : best),
      undefined,
    )
  if (found === undefined) return undefined
  return attachedEdgeIsStrictlyNearer(wound, point, found.gap)
    ? undefined
    : { edgeId: found.edge.id, position: found.position }
}

/**
 * The open edges of the porch that hold room for one more flight, as segments from the start to
 * the end of each edge along the counterclockwise outline, in outline order. Room is whatever
 * `hasRoomForNewFlight` finds.
 */
export function freeOpenEdgeSegments(porch: Porch): [Point, Point][] {
  const wound = woundStoredPorch(porch)
  return wound.outline
    .filter((edge) => edge.kind === 'open')
    .filter((edge) => hasRoomForNewFlight(wound, edge))
    .map((edge): [Point, Point] => [edge.start, edgeEnd(wound.outline, edge)])
}
