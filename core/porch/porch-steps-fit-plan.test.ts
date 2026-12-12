import { describe, expect, it } from 'vitest'
import { SAMPLE_STEPS_WIDTH_MM, samplePorch } from './porch-samples-test-support'
import { stepsFittedTo } from './porch-steps-fit'
import {
  flightAt,
  onlyFlight,
  outlineWithWestSideAt,
  southFlightPlanSpan,
} from './porch-steps-test-support'

const OLD_SPAN = { from: 2400, to: 2400 + SAMPLE_STEPS_WIDTH_MM }
const SMALL_MOVE_MM = 500
const LARGE_MOVE_MM = 3000

describe('stepsFittedTo when the start corner of the flight edge moves', () => {
  it('keeps a flight that still fits at its old place in plan', () => {
    const porch = samplePorch()
    const outline = outlineWithWestSideAt(porch, SMALL_MOVE_MM)

    const flight = onlyFlight(stepsFittedTo(porch, outline))

    expect(southFlightPlanSpan(outline, flight)).toEqual(OLD_SPAN)
  })

  it('moves a flight that no longer fits the least distance, flush with the nearer end', () => {
    const porch = samplePorch()
    const outline = outlineWithWestSideAt(porch, LARGE_MOVE_MM)

    const flight = onlyFlight(stepsFittedTo(porch, outline))

    expect(southFlightPlanSpan(outline, flight)).toEqual({
      from: LARGE_MOVE_MM,
      to: LARGE_MOVE_MM + SAMPLE_STEPS_WIDTH_MM,
    })
  })
})

describe('stepsFittedTo when the flight edge is new to the outline', () => {
  it('keeps the stored position of a flight whose edge is new to the outline', () => {
    const stored = samplePorch()
    const outline = outlineWithWestSideAt(stored, SMALL_MOVE_MM).map((edge) =>
      edge.id === 'south' ? { ...edge, id: 'south-renamed' } : edge,
    )
    const flight = flightAt(stored, 'front-steps', stored.steps[0]?.position ?? 0)
    const porch = { ...stored, steps: [{ ...flight, edgeId: 'south-renamed' }] }

    const fitted = onlyFlight(stepsFittedTo(porch, outline))

    expect(fitted.position).toBe(flight.position)
  })
})
