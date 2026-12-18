import type { Porch, PorchEdge, PorchSteps } from '../model/porch'
import { edgeLength } from './porch-flight-span'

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

/**
 * The steps of the porch with one more flight, last in the list, at the middle of the longest
 * open edge that holds no flight. Undefined when every open edge holds a flight.
 * On a tie in length, the first edge in outline order wins. On an edge shorter than the default
 * width, the flight is as wide as the edge. The new flight gets a fresh random id; the function
 * is otherwise pure.
 */
export function withNewPorchSteps(porch: Porch): PorchSteps[] | undefined {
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
