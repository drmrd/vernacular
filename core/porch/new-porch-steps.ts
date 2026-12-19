import type { Porch, PorchEdge, PorchSteps } from '../model/porch'
import { edgeLength } from './porch-flight-span'
import { flightFittedTo } from './porch-steps-fit'
import { flightsSlidApart } from './porch-steps-slide'

export interface NewFlightPlace {
  readonly edgeId: string
  /** Distance of the flight's center from the edge's start, along the outline. */
  readonly position: number
}

export const NEW_PORCH_STEPS_WIDTH_MM = 1200
export const NEW_PORCH_STEPS_TREAD_DEPTH_MM = 280

function longestFreeOpenEdge(porch: Porch): PorchEdge | undefined {
  const free = porch.outline.filter(
    (edge) => edge.kind === 'open' && !porch.steps.some((flight) => flight.edgeId === edge.id),
  )
  let longest: PorchEdge | undefined
  for (const edge of free) {
    if (
      longest === undefined ||
      edgeLength(porch.outline, edge) > edgeLength(porch.outline, longest)
    ) {
      longest = edge
    }
  }
  return longest
}

function newFlightOn(edge: PorchEdge, position: number): PorchSteps {
  return {
    id: globalThis.crypto.randomUUID(),
    edgeId: edge.id,
    position,
    width: NEW_PORCH_STEPS_WIDTH_MM,
    treadDepth: NEW_PORCH_STEPS_TREAD_DEPTH_MM,
  }
}

/** The steps with one more flight at the place, fitted to its open edge and slid clear of the rest. */
function withNewPorchStepsAt(porch: Porch, at: NewFlightPlace): PorchSteps[] | undefined {
  const edge = porch.outline.find((candidate) => candidate.id === at.edgeId)
  if (edge === undefined || edge.kind !== 'open') return undefined
  const length = edgeLength(porch.outline, edge)
  const fitted = flightFittedTo(newFlightOn(edge, at.position), length)
  const byPosition = [...porch.steps.filter((flight) => flight.edgeId === edge.id), fitted].sort(
    (earlier, later) => earlier.position - later.position,
  )
  const slid = flightsSlidApart(byPosition, length)
  const slidOf = (flight: PorchSteps): PorchSteps | undefined => slid[byPosition.indexOf(flight)]
  const moved = [...porch.steps, fitted].map((flight) => slidOf(flight) ?? flight)
  return slid.length === byPosition.length ? moved : undefined
}

/**
 * The steps of the porch with one more flight, last in the list, at the middle of the longest
 * open edge that holds no flight. Undefined when every open edge holds a flight.
 * On a tie in length, the first edge in outline order wins. On an edge shorter than the default
 * width, the flight is as wide as the edge. The new flight gets a fresh random id; the function
 * is otherwise pure.
 * With `at`, the flight is instead centered at that place on that edge, moved flush when it would
 * pass an edge end, narrowed to a short edge, and slid clear of flights already on the edge.
 * Undefined when the edge is unknown or attached, or the flights no longer all fit.
 */
export function withNewPorchSteps(porch: Porch, at?: NewFlightPlace): PorchSteps[] | undefined {
  if (at !== undefined) return withNewPorchStepsAt(porch, at)
  const edge = longestFreeOpenEdge(porch)
  if (edge === undefined) return undefined
  const length = edgeLength(porch.outline, edge)
  const flight: PorchSteps = {
    id: globalThis.crypto.randomUUID(),
    edgeId: edge.id,
    position: length / 2,
    width: Math.min(NEW_PORCH_STEPS_WIDTH_MM, length),
    treadDepth: NEW_PORCH_STEPS_TREAD_DEPTH_MM,
  }
  return [...porch.steps, flight]
}
