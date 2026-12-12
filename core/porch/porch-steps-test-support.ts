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
