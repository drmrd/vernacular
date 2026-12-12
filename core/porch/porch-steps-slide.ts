import { LENGTH_TOLERANCE_MM } from '../geometry/tolerance'
import type { PorchSteps } from '../model/porch'

function startOf(flight: PorchSteps): number {
  return flight.position - flight.width / 2
}

function endOf(flight: PorchSteps): number {
  return flight.position + flight.width / 2
}

/** Each flight that overlaps the one before it starts where that one ends. */
function pushedForward(flights: readonly PorchSteps[]): PorchSteps[] {
  const pushed: PorchSteps[] = []
  for (const flight of flights) {
    const before = pushed.at(-1)
    const overlaps = before !== undefined && startOf(flight) < endOf(before) - LENGTH_TOLERANCE_MM
    pushed.push(overlaps ? { ...flight, position: endOf(before) + flight.width / 2 } : flight)
  }
  return pushed
}

/** From the last flight back, each flight ends by the next one's start or the edge end. */
function slidBack(flights: readonly PorchSteps[], length: number): PorchSteps[] {
  const slid: PorchSteps[] = []
  for (const flight of [...flights].reverse()) {
    const after = slid[0]
    const limit = after === undefined ? length : startOf(after)
    const passes = endOf(flight) > limit + LENGTH_TOLERANCE_MM
    slid.unshift(passes ? { ...flight, position: limit - flight.width / 2 } : flight)
  }
  return slid
}

/**
 * The flights of one edge, each fitted alone and given in order of position, slid apart so that no
 * two overlap and none passes an edge end. While they cannot all fit, the last flight is dropped.
 */
export function flightsSlidApart(flights: readonly PorchSteps[], length: number): PorchSteps[] {
  const slid = slidBack(pushedForward(flights), length)
  const first = slid[0]
  if (first === undefined || startOf(first) >= -LENGTH_TOLERANCE_MM) return slid
  return flightsSlidApart(flights.slice(0, -1), length)
}
