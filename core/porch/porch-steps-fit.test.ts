import { describe, expect, it } from 'vitest'
import type { Porch, PorchEdge, PorchSteps } from '../model/porch'
import { checkedPorch } from './porch-rules'
import { samplePorch } from './porch-samples-test-support'
import { stepsFittedTo } from './porch-steps-fit'

const SAMPLE_PORCH_LENGTH_MM = 6000
const SAMPLE_STEPS_WIDTH_MM = 1200
const SHORTER_SOUTH_LENGTH_MM = 2400
const NARROW_SOUTH_LENGTH_MM = 800
const LONGER_SOUTH_LENGTH_MM = 4000
const EDGE_TOLERANCE_MM = 0.5

/** The sample outline with its east side moved so the south edge runs this long. */
function outlineWithSouthLength(porch: Porch, length: number): PorchEdge[] {
  return porch.outline.map((edge) =>
    edge.start.x === SAMPLE_PORCH_LENGTH_MM
      ? { ...edge, start: { ...edge.start, x: length } }
      : edge,
  )
}

function outlineWithSouthKind(porch: Porch, kind: PorchEdge['kind']): PorchEdge[] {
  return porch.outline.map((edge) => (edge.id === 'south' ? { ...edge, kind } : edge))
}

function onlyFlight(steps: readonly PorchSteps[]): PorchSteps {
  expect(steps).toHaveLength(1)
  const [flight] = steps
  if (flight === undefined) throw new Error('Expected one flight of steps')
  return flight
}

function expectFlightWithin(flight: PorchSteps, edgeLength: number): void {
  expect(flight.edgeId).toBe('south')
  expect(flight.position - flight.width / 2).toBeGreaterThanOrEqual(-EDGE_TOLERANCE_MM)
  expect(flight.position + flight.width / 2).toBeLessThanOrEqual(edgeLength + EDGE_TOLERANCE_MM)
}

describe('stepsFittedTo', () => {
  it('returns the steps of the porch itself when the outline is unchanged', () => {
    const porch = samplePorch()

    expect(stepsFittedTo(porch, porch.outline)).toBe(porch.steps)
  })

  it('moves a flight along its edge to stay inside a shortened edge', () => {
    const porch = samplePorch()
    const outline = outlineWithSouthLength(porch, SHORTER_SOUTH_LENGTH_MM)

    const steps = stepsFittedTo(porch, outline)

    const flight = onlyFlight(steps)
    expectFlightWithin(flight, SHORTER_SOUTH_LENGTH_MM)
    expect(flight.width).toBe(SAMPLE_STEPS_WIDTH_MM)
    expect(() => checkedPorch({ ...porch, outline, steps })).not.toThrow()
  })

  it('narrows a flight that is wider than its shortened edge', () => {
    const porch = samplePorch()
    const outline = outlineWithSouthLength(porch, NARROW_SOUTH_LENGTH_MM)

    const steps = stepsFittedTo(porch, outline)

    const flight = onlyFlight(steps)
    expectFlightWithin(flight, NARROW_SOUTH_LENGTH_MM)
    expect(flight.width).toBeLessThan(SAMPLE_STEPS_WIDTH_MM)
    expect(flight.width).toBeGreaterThan(0)
  })

  it('drops a flight whose edge is now attached', () => {
    const porch = samplePorch()

    const steps = stepsFittedTo(porch, outlineWithSouthKind(porch, 'attached'))

    expect(steps).toEqual([])
  })

  it('drops a flight whose edge is no longer in the outline', () => {
    const porch = samplePorch()
    const outline = porch.outline.map((edge) =>
      edge.id === 'south' ? { ...edge, id: 'front' } : edge,
    )

    expect(stepsFittedTo(porch, outline)).toEqual([])
  })

  it('keeps a flight that still fits as the same object', () => {
    const porch = samplePorch()
    const outline = outlineWithSouthLength(porch, LONGER_SOUTH_LENGTH_MM)

    const steps = stepsFittedTo(porch, outline)

    expect(onlyFlight(steps)).toBe(onlyFlight(porch.steps))
  })
})
