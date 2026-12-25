import { distance } from '../geometry/point'
import { pointOnSegment } from '../geometry/segment'
import { JOIN_DISTANCE_MM } from '../geometry/tolerance'
import type { Porch, PorchEdge, PorchSteps } from '../model/porch'
import { pointAtPlace } from './new-porch-steps'
import { edgeEnd } from './porch-flight-span'
import { stepsFittedTo } from './porch-steps-fit'

/**
 * The flights that still stand on an open edge of the new outline, each in its place in plan on the
 * edge that is there now. That is another edge where an arm splits the old one, or where a resize
 * folds two into one.
 */
export function flightsLeftBy(porch: Porch, outline: readonly PorchEdge[]): PorchSteps[] {
  const standing = porch.steps.flatMap((flight) => {
    const center = pointAtPlace(porch.outline, flight)
    const edge = outline.find(
      (candidate) =>
        candidate.kind === 'open' &&
        center !== undefined &&
        pointOnSegment(center, candidate.start, edgeEnd(outline, candidate), JOIN_DISTANCE_MM),
    )
    if (center === undefined || edge === undefined) return []
    return [{ ...flight, edgeId: edge.id, position: distance(edge.start, center) }]
  })
  return stepsFittedTo({ ...porch, outline: [...outline], steps: standing }, outline)
}
