import { woundByArea } from '../geometry/convex-loop-rules'
import type { Porch, PorchEdge, PorchSteps } from '../model/porch'
import type { Point } from '../model/types'
import { flightsLeftBy } from './porch-flights-left'
import { movedOutline, type PorchHandle } from './porch-handles'
import { stepsFittedTo } from './porch-steps-fit'

export interface PorchResize {
  readonly handle: Pick<PorchHandle, 'kind' | 'edgeId'>
  readonly point: Point
  /** The outline that the resize gives, with folded arms taken out. */
  readonly outline: readonly PorchEdge[]
}

/**
 * The flights of the porch on the resized outline, measured along it wound counterclockwise. Where
 * the resize folds an arm away, the flights are fitted to the moved outline first, while each edge
 * still has its own id, and then keep their places in plan on the edges that became one. Only a
 * flight on a side with no length left goes. Without a fold this is `stepsFittedTo`.
 */
export function stepsAfterResize(
  porch: Porch,
  { handle, point, outline }: PorchResize,
): PorchSteps[] {
  const folds = outline.length !== porch.outline.length
  const moved = folds ? movedOutline(porch, handle, point) : undefined
  if (moved === undefined) return stepsFittedTo(porch, outline)
  const before = woundByArea(moved).edges
  const after = woundByArea(outline).edges
  const fitted = stepsFittedTo(porch, moved)
  return flightsLeftBy({ ...porch, outline: before, steps: fitted }, after)
}
