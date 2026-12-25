import { woundByArea } from '../geometry/convex-loop-rules'
import { midpoint } from '../geometry/point'
import { pointOnSegment } from '../geometry/segment'
import { JOIN_DISTANCE_MM, LENGTH_TOLERANCE_MM } from '../geometry/tolerance'
import type { Porch, PorchEdge, PorchSteps } from '../model/porch'
import type { Point } from '../model/types'
import { edgeEnd, edgeLength } from './porch-flight-span'
import { movedOutline, type PorchHandle } from './porch-handles'
import { positionCarriedTo, stepsFittedTo } from './porch-steps-fit'
import { woundStoredPorch } from './porch-winding'

export interface PorchResize {
  readonly handle: Pick<PorchHandle, 'kind' | 'edgeId'>
  readonly point: Point
  /** The outline that the resize gives, with folded arms taken out. */
  readonly outline: readonly PorchEdge[]
}

/** The middle of the edge with the id, or none when there is no such edge or it has no length. */
function middleOfEdge(outline: readonly PorchEdge[], edgeId: string): Point | undefined {
  const edge = outline.find(({ id }) => id === edgeId)
  if (edge === undefined || edgeLength(outline, edge) <= LENGTH_TOLERANCE_MM) return undefined
  return midpoint(edge.start, edgeEnd(outline, edge))
}

/** The open edge of the outline that runs through the point. */
function openEdgeThrough(outline: readonly PorchEdge[], point: Point): PorchEdge | undefined {
  return outline.find(
    (edge) =>
      edge.kind === 'open' &&
      pointOnSegment(point, edge.start, edgeEnd(outline, edge), JOIN_DISTANCE_MM),
  )
}

/**
 * The flights of the porch on the resized outline, measured along it wound counterclockwise. Where
 * the resize folds an arm away, the moved outline, in which each edge still has its own id, tells
 * which edge each old edge became. Each flight goes to that edge at its stored place in plan, and
 * only then are the flights fitted, so a side that the drag shortens does not narrow a flight that
 * the merged edge has room for. A flight on a side with no length left goes. Without a fold this is
 * `stepsFittedTo`.
 */
export function stepsAfterResize(
  porch: Porch,
  { handle, point, outline }: PorchResize,
): PorchSteps[] {
  const folds = outline.length !== porch.outline.length
  const moved = folds ? movedOutline(porch, handle, point) : undefined
  if (moved === undefined) return stepsFittedTo(porch, outline)
  const stored = woundStoredPorch(porch)
  const after = woundByArea(outline).edges
  const steps = stored.steps.flatMap((flight) => {
    const middle = middleOfEdge(moved, flight.edgeId)
    const edge = middle && openEdgeThrough(after, middle)
    if (edge === undefined) return []
    const position = positionCarriedTo(flight, edge, { before: stored.outline, after })
    return [{ ...flight, edgeId: edge.id, position }]
  })
  return stepsFittedTo({ ...porch, outline: after, steps }, after)
}
