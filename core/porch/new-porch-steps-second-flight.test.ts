import { describe, expect, it } from 'vitest'
import { withNewPorchSteps } from './new-porch-steps'
import { porchWithFlightOnEveryOpenSide, SAMPLE_STEPS_WIDTH_MM } from './porch-samples-test-support'

describe('withNewPorchSteps for a porch whose open edges all hold a flight', () => {
  it('adds a flight on the edge that still has room, beside the flight it already holds', () => {
    const porch = porchWithFlightOnEveryOpenSide()
    const existing = porch.steps.find((flight) => flight.edgeId === 'south')!

    const steps = withNewPorchSteps(porch)

    expect(steps).toHaveLength(porch.steps.length + 1)
    const added = steps!.at(-1)!
    expect(added.edgeId).toBe('south')
    expect(Math.abs(added.position - existing.position)).toBeGreaterThanOrEqual(
      SAMPLE_STEPS_WIDTH_MM,
    )
  })
})
