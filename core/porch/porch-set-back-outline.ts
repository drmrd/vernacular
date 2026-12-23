import { cornersOf, nextOf, previousOf } from '../geometry/convex-loop-rules'
import { snapPointToDerivedGrid } from '../geometry/tolerance'
import type { Porch } from '../model/porch'
import type { Point } from '../model/types'
import { cornerBetween, movedEdgeLine } from './porch-column-line'

/**
 * The corners of the porch outline with every open edge moved inward by `setback` and every attached
 * edge left on the wall. The outer faces of the piers lie on the outline, so what stands on these
 * corners stands behind them. A porch with no piers keeps its outline. A setback deeper than half a
 * pier stops at the column line, the deepest line on which the porch rules keep every edge.
 */
export function setBackCorners(porch: Porch, setback: number): Point[] {
  if (porch.supports === undefined) return cornersOf(porch.outline)
  const inset = Math.min(setback, porch.supports.pierWidth / 2)
  const lines = porch.outline.map((edge, index) =>
    movedEdgeLine(
      edge.start,
      nextOf(porch.outline, index, edge).start,
      edge.kind === 'open' ? inset : 0,
    ),
  )
  return lines.map((line, index) =>
    snapPointToDerivedGrid(cornerBetween(previousOf(lines, index, line), line)),
  )
}
