import { nextOf } from '../geometry/convex-loop-rules'
import { distance } from '../geometry/point'
import { LENGTH_TOLERANCE_MM } from '../geometry/tolerance'
import type { PorchEdge, PorchSteps } from '../model/porch'

/** The length of an outline edge, from its start to the start of the next edge. */
export function edgeLength(outline: readonly PorchEdge[], edge: PorchEdge): number {
  return distance(edge.start, nextOf(outline, outline.indexOf(edge), edge).start)
}

/** Whether the flight spans no farther than either end of an edge of this length. */
export function flightLiesWithin(flight: PorchSteps, length: number): boolean {
  const halfWidth = flight.width / 2
  return (
    flight.position - halfWidth >= -LENGTH_TOLERANCE_MM &&
    flight.position + halfWidth <= length + LENGTH_TOLERANCE_MM
  )
}
