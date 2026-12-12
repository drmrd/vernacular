import { expect } from 'vitest'
import type { Porch, PorchEdge, PorchSteps } from '../model/porch'
import { SAMPLE_PORCH_LENGTH_MM } from './porch-samples-test-support'

/** The sample outline with its east side moved so the south edge runs this long. */
export function outlineWithSouthLength(porch: Porch, length: number): PorchEdge[] {
  return porch.outline.map((edge) =>
    edge.start.x === SAMPLE_PORCH_LENGTH_MM
      ? { ...edge, start: { ...edge.start, x: length } }
      : edge,
  )
}

export function onlyFlight(steps: readonly PorchSteps[]): PorchSteps {
  expect(steps).toHaveLength(1)
  const [flight] = steps
  if (flight === undefined) throw new Error('Expected one flight of steps')
  return flight
}

/** The sample flight of steps with another id and position. */
export function flightAt(porch: Porch, id: string, position: number): PorchSteps {
  return { ...onlyFlight(porch.steps), id, position }
}

/** The sample outline with its west side moved east, so the south edge starts this far east. */
export function outlineWithWestSideAt(porch: Porch, x: number): PorchEdge[] {
  return porch.outline.map((edge) =>
    edge.start.x === 0 ? { ...edge, start: { ...edge.start, x } } : edge,
  )
}

/** The plan x range a flight on the sample's south edge covers, whichever way positions run. */
export function southFlightPlanSpan(
  outline: readonly PorchEdge[],
  flight: PorchSteps,
): { from: number; to: number } {
  const index = outline.findIndex((edge) => edge.id === flight.edgeId)
  const south = outline[index]
  const next = outline[(index + 1) % outline.length]
  if (south === undefined || next === undefined) throw new Error('Expected the flight edge')
  const sign = Math.sign(next.start.x - south.start.x)
  const center = south.start.x + sign * flight.position
  return { from: center - flight.width / 2, to: center + flight.width / 2 }
}
