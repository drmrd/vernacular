import { nextOf } from '../geometry/convex-loop-rules'
import { distance } from '../geometry/point'
import { LENGTH_TOLERANCE_MM } from '../geometry/tolerance'
import type { Porch, PorchEdge, PorchSteps } from '../model/porch'

function edgeLength(outline: readonly PorchEdge[], edge: PorchEdge): number {
  return distance(edge.start, nextOf(outline, outline.indexOf(edge), edge).start)
}

function liesWithin(flight: PorchSteps, length: number): boolean {
  const halfWidth = flight.width / 2
  return (
    flight.position - halfWidth >= -LENGTH_TOLERANCE_MM &&
    flight.position + halfWidth <= length + LENGTH_TOLERANCE_MM
  )
}

/** The flight moved the least distance along an edge of this length, or narrowed to fill it. */
function flightFittedTo(flight: PorchSteps, length: number): PorchSteps {
  if (liesWithin(flight, length)) return flight
  if (flight.width > length) return { ...flight, width: length, position: length / 2 }
  const halfWidth = flight.width / 2
  const position = Math.min(Math.max(flight.position, halfWidth), length - halfWidth)
  return { ...flight, position }
}

/**
 * The flights of the porch fitted to a new outline. A flight on an edge that is gone or now
 * attached is dropped. When no flight changes, the porch's own steps array is returned.
 */
export function stepsFittedTo(porch: Porch, outline: readonly PorchEdge[]): PorchSteps[] {
  const fitted = porch.steps.flatMap((flight) => {
    const edge = outline.find((candidate) => candidate.id === flight.edgeId)
    if (edge === undefined || edge.kind === 'attached') return []
    return [flightFittedTo(flight, edgeLength(outline, edge))]
  })
  const unchanged =
    fitted.length === porch.steps.length &&
    fitted.every((flight, index) => flight === porch.steps[index])
  return unchanged ? porch.steps : fitted
}
