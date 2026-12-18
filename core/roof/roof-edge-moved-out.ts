import { lineIntersection } from '../geometry/segment'
import { dot, leftNormal, negate, shift, subtract } from '../geometry/vector'
import type { Roof } from '../model/roof'
import { acceptedRoof } from './roof-rules'

/**
 * The roof with one edge's line moved out, away from the inside of the roof, by `distance`. The
 * edge's start meets the previous edge's line and the next edge's start meets the next edge's
 * line, so the neighbors keep their directions. Ids, kinds, pitch, overhangs, and plate stay.
 * Undefined when a neighbor is parallel to the edge, when the edge turns around, or when the
 * moved roof is not accepted. The input is an accepted (counterclockwise) roof.
 */
export function roofWithEdgeMovedOut(
  roof: Roof,
  edgeId: string,
  distance: number,
): Roof | undefined {
  const count = roof.outline.length
  const index = roof.outline.findIndex((edge) => edge.id === edgeId)
  const edge = roof.outline[index]
  const before = roof.outline[(index + count - 1) % count]
  const after = roof.outline[(index + 1) % count]
  const following = roof.outline[(index + 2) % count]
  if (!edge || !before || !after || !following) return undefined
  const direction = subtract(after.start, edge.start)
  const movedLinePoint = shift(edge.start, negate(leftNormal(edge.start, after.start)), distance)
  const movedStart = lineIntersection(
    movedLinePoint,
    direction,
    before.start,
    subtract(edge.start, before.start),
  )
  const movedAfterStart = lineIntersection(
    movedLinePoint,
    direction,
    after.start,
    subtract(following.start, after.start),
  )
  if (!movedStart || !movedAfterStart) return undefined
  if (dot(subtract(movedAfterStart, movedStart), direction) <= 0) return undefined
  const outline = roof.outline.map((candidate, candidateIndex) => {
    if (candidateIndex === index) return { ...candidate, start: movedStart }
    if (candidateIndex === (index + 1) % count) return { ...candidate, start: movedAfterStart }
    return candidate
  })
  return acceptedRoof({ ...roof, outline })
}
