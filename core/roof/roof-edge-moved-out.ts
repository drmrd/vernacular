import { nextOf, previousOf } from '../geometry/convex-loop-rules'
import { lineIntersection } from '../geometry/segment'
import { leftPerp, negate, shift, subtract, unit } from '../geometry/vector'
import type { Roof } from '../model/roof'
import { acceptedRoof } from './roof-rules'

/**
 * The roof with one edge's line moved out, away from the inside of the roof, by `distance`. The
 * edge's start meets the previous edge's line and the next edge's start meets the next edge's
 * line, so the neighbors keep their directions. Ids, kinds, pitch, overhangs, and plate stay.
 * Undefined when the moved roof is not accepted, which covers a moved edge that passes its
 * neighbors' meeting point. The input is an accepted (counterclockwise) roof and `distance` is
 * zero or more.
 */
export function roofWithEdgeMovedOut(
  roof: Roof,
  edgeId: string,
  distance: number,
): Roof | undefined {
  const count = roof.outline.length
  const index = roof.outline.findIndex((edge) => edge.id === edgeId)
  const edge = roof.outline[index]
  if (!edge) return undefined
  const previous = previousOf(roof.outline, index, edge)
  const next = nextOf(roof.outline, index, edge)
  const nextAfterNext = nextOf(roof.outline, index + 1, next)
  const direction = subtract(next.start, edge.start)
  const movedLinePoint = shift(edge.start, negate(leftPerp(unit(direction))), distance)
  const movedStart = lineIntersection(
    movedLinePoint,
    direction,
    previous.start,
    subtract(edge.start, previous.start),
  )
  const movedAfterStart = lineIntersection(
    movedLinePoint,
    direction,
    next.start,
    subtract(nextAfterNext.start, next.start),
  )
  if (!movedStart || !movedAfterStart) return undefined
  const outline = roof.outline.map((candidate, candidateIndex) => {
    if (candidateIndex === index) return { ...candidate, start: movedStart }
    if (candidateIndex === (index + 1) % count) return { ...candidate, start: movedAfterStart }
    return candidate
  })
  return acceptedRoof({ ...roof, outline })
}
