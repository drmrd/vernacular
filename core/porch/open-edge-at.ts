import { nextOf } from '../geometry/convex-loop-rules'
import { distance } from '../geometry/point'
import { nearestPointOnSegment } from '../geometry/segment'
import { LENGTH_TOLERANCE_MM } from '../geometry/tolerance'
import type { PorchEdge, Porch } from '../model/porch'
import type { Point } from '../model/types'
import { withNewPorchSteps, type NewFlightPlace } from './new-porch-steps'
import { edgeLength } from './porch-flight-span'
import { woundStoredPorch } from './porch-winding'

interface EdgeUnderPoint {
  readonly edge: PorchEdge
  readonly position: number
  readonly gap: number
}

function edgeUnderPoint(
  outline: readonly PorchEdge[],
  edge: PorchEdge,
  point: Point,
): EdgeUnderPoint {
  const end = nextOf(outline, outline.indexOf(edge), edge).start
  const nearest = nearestPointOnSegment(point, edge.start, end)
  return { edge, position: distance(edge.start, nearest), gap: distance(point, nearest) }
}

/** Whether `candidate` is closer than `best`, or as close and the earlier of the two around the loop. */
function closerThan(
  outline: readonly PorchEdge[],
  candidate: EdgeUnderPoint,
  best: EdgeUnderPoint | undefined,
): boolean {
  if (best === undefined) return true
  if (Math.abs(candidate.gap - best.gap) > LENGTH_TOLERANCE_MM) return candidate.gap < best.gap
  return nextOf(outline, outline.indexOf(candidate.edge), candidate.edge) === best.edge
}

/**
 * The open edge of the porch within `toleranceMm` of the point, and the point's distance from the
 * edge's start along the outline wound counterclockwise, whichever way the outline is stored. An
 * attached edge is never found. The nearest edge wins; on a tie, as at a corner two open edges
 * share, the edge that comes first in the counterclockwise outline wins, the one that ends at
 * the corner.
 */
export function openEdgeAt(
  porch: Porch,
  point: Point,
  toleranceMm: number,
): NewFlightPlace | undefined {
  const { outline } = woundStoredPorch(porch)
  const found = outline
    .filter((edge) => edge.kind === 'open')
    .map((edge) => edgeUnderPoint(outline, edge, point))
    .filter(({ gap }) => gap <= toleranceMm)
    .reduce<EdgeUnderPoint | undefined>(
      (best, candidate) => (closerThan(outline, candidate, best) ? candidate : best),
      undefined,
    )
  return found === undefined ? undefined : { edgeId: found.edge.id, position: found.position }
}

/**
 * The open edges of the porch that hold room for one more flight, as segments from the start to
 * the end of each edge along the counterclockwise outline, in outline order. Room is whatever
 * `withNewPorchSteps` can place a flight in.
 */
export function freeOpenEdgeSegments(porch: Porch): [Point, Point][] {
  const wound = woundStoredPorch(porch)
  return wound.outline
    .filter((edge) => edge.kind === 'open')
    .filter(
      (edge) =>
        withNewPorchSteps(wound, {
          edgeId: edge.id,
          position: edgeLength(wound.outline, edge) / 2,
        }) !== undefined,
    )
    .map((edge): [Point, Point] => [
      edge.start,
      nextOf(wound.outline, wound.outline.indexOf(edge), edge).start,
    ])
}
