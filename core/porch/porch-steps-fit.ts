import { nextOf, woundByArea } from '../geometry/convex-loop-rules'
import { distance } from '../geometry/point'
import { LENGTH_TOLERANCE_MM } from '../geometry/tolerance'
import type { Porch, PorchEdge, PorchSteps } from '../model/porch'
import { woundStoredPorch } from './porch-rules'
import { flightsSlidApart } from './porch-steps-slide'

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

/** Each flight fitted alone, slid apart from the others on its edge, keyed by flight id. */
function flightsSlidOnEdges(
  flights: readonly PorchSteps[],
  outline: readonly PorchEdge[],
): Map<string, PorchSteps> {
  const slid = new Map<string, PorchSteps>()
  for (const edge of outline) {
    const onEdge = flights
      .filter((flight) => flight.edgeId === edge.id)
      .sort((first, second) => first.position - second.position)
    const length = edgeLength(outline, edge)
    flightsSlidApart(onEdge, length).forEach((flight) => slid.set(flight.id, flight))
  }
  return slid
}

/**
 * The flights of the porch fitted to a new outline, measured along it wound counterclockwise. The
 * stored porch is wound first, since a file may store it clockwise. A flight on an edge that is
 * gone, now attached, or now zero length is dropped, and flights on one edge slide apart to make
 * room, the last one dropped when they cannot all fit. When no flight changes, the porch's own
 * steps array is returned.
 */
export function stepsFittedTo(porch: Porch, outline: readonly PorchEdge[]): PorchSteps[] {
  const stored = woundStoredPorch(porch).steps
  const wound = woundByArea(outline).edges
  const alone = stored.flatMap((flight) => {
    const edge = wound.find((candidate) => candidate.id === flight.edgeId)
    if (edge === undefined || edge.kind === 'attached') return []
    const length = edgeLength(wound, edge)
    if (length <= LENGTH_TOLERANCE_MM) return []
    return [flightFittedTo(flight, length)]
  })
  const slid = flightsSlidOnEdges(alone, wound)
  const fitted = alone.flatMap((flight) => slid.get(flight.id) ?? [])
  const unchanged =
    fitted.length === stored.length && fitted.every((flight, index) => flight === stored[index])
  return unchanged ? stored : fitted
}
