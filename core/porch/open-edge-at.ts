import { previousOf } from '../geometry/convex-loop-rules'
import { distance } from '../geometry/point'
import { distanceToSegment, nearestPointOnSegment } from '../geometry/segment'
import { LENGTH_TOLERANCE_MM } from '../geometry/tolerance'
import type { PorchEdge, Porch } from '../model/porch'
import type { Point } from '../model/types'
import { hasRoomForNewFlight, type NewFlightPlace } from './new-porch-steps'
import { edgeEnd } from './porch-flight-span'
import type { PorchContext } from './porch-levels'
import { woundStoredPorch } from './porch-winding'

interface EdgeUnderPoint {
  readonly edge: PorchEdge
  readonly position: number
  readonly gap: number
  readonly hasRoom: boolean
}

function edgeUnderPoint(
  outline: readonly PorchEdge[],
  edge: PorchEdge,
  point: Point,
): Omit<EdgeUnderPoint, 'hasRoom'> {
  const end = edgeEnd(outline, edge)
  const nearest = nearestPointOnSegment(point, edge.start, end)
  return {
    edge,
    position: distance(edge.start, nearest),
    gap: distance(point, nearest),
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

/** The edges at the least distance from the point, each compared with the nearest one. */
function nearestEdges(edges: readonly EdgeUnderPoint[]): EdgeUnderPoint[] {
  const leastGap = Math.min(...edges.map(({ gap }) => gap))
  return edges.filter(({ gap }) => gap <= leastGap + LENGTH_TOLERANCE_MM)
}

/** The edges that pass the test, or all of them when none does. */
function preferring(
  edges: readonly EdgeUnderPoint[],
  passes: (edge: EdgeUnderPoint) => boolean,
): readonly EdgeUnderPoint[] {
  const passing = edges.filter(passes)
  return passing.length > 0 ? passing : edges
}

/**
 * The one edge of a tie. The edges with room for a flight stay, if any has room. Of those, the
 * ones that start a run of neighbors stay, unless the run goes all the way around. The id that
 * sorts first decides between the rest.
 */
function winnerOfTie(
  outline: readonly PorchEdge[],
  tied: readonly EdgeUnderPoint[],
): EdgeUnderPoint | undefined {
  const usable = preferring(tied, ({ hasRoom }) => hasRoom)
  const usableEdges = usable.map(({ edge }) => edge)
  const runStarts = preferring(
    usable,
    ({ edge }) => !usableEdges.includes(previousOf(outline, outline.indexOf(edge), edge)),
  )
  return [...runStarts].sort((first, second) => (first.edge.id < second.edge.id ? -1 : 1))[0]
}

/**
 * The open edge of the porch within `toleranceMm` of the point, and the point's distance from the
 * edge's start along the outline wound counterclockwise, whichever way the outline is stored. An
 * attached edge is never found, and an open edge is not found when an attached edge is strictly
 * nearer the point. The nearest open edge wins. Edges as near as the nearest one tie: those with
 * room for one more flight go first, then those whose previous edge in the outline is not in the
 * tie, then the id that sorts first. At a corner of two open edges with room, the edge that ends
 * there wins. With a context, an edge has room only where a flight stands clear of its solids.
 */
// eslint-disable-next-line max-params -- a porch, a point, its reach, and the optional house around
export function openEdgeAt(
  porch: Porch,
  point: Point,
  toleranceMm: number,
  context?: PorchContext,
): NewFlightPlace | undefined {
  const wound = woundStoredPorch(porch)
  const { outline } = wound
  const withinReach = outline
    .filter((edge) => edge.kind === 'open')
    .map((edge) => ({
      ...edgeUnderPoint(outline, edge, point),
      hasRoom: hasRoomForNewFlight(wound, edge, context),
    }))
    .filter(({ gap }) => gap <= toleranceMm)
  const found = winnerOfTie(outline, nearestEdges(withinReach))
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
export function freeOpenEdgeSegments(porch: Porch, context?: PorchContext): [Point, Point][] {
  const wound = woundStoredPorch(porch)
  return wound.outline
    .filter((edge) => edge.kind === 'open')
    .filter((edge) => hasRoomForNewFlight(wound, edge, context))
    .map((edge): [Point, Point] => [edge.start, edgeEnd(wound.outline, edge)])
}
