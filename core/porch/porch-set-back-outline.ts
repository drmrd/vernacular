import { cornersOf, nextOf, previousOf } from '../geometry/convex-loop-rules'
import { snapPointToDerivedGrid } from '../geometry/tolerance'
import type { Porch } from '../model/porch'
import type { Point } from '../model/types'
import { cornerBetween, movedEdgeLine } from './porch-column-line'

interface EdgeMoves {
  /** How far each open edge moves inward. */
  setback: number
  /** How far each attached edge moves outward, past the wall line. */
  wallLap: number
}

/**
 * The corners of the porch outline with its edges moved off the outer faces of the piers, which lie
 * on the outline. A porch with no piers keeps its outline. A setback is at most half a pier width.
 */
export function setBackCorners(porch: Porch, { setback, wallLap }: EdgeMoves): Point[] {
  if (porch.supports === undefined) return cornersOf(porch.outline)
  const inset = Math.min(setback, porch.supports.pierWidth / 2)
  const lines = porch.outline.map((edge, index) =>
    movedEdgeLine(
      edge.start,
      nextOf(porch.outline, index, edge).start,
      edge.kind === 'open' ? inset : -wallLap,
    ),
  )
  return lines.map((line, index) =>
    snapPointToDerivedGrid(cornerBetween(previousOf(lines, index, line), line)),
  )
}
