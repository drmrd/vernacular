import { describe, expect, it } from 'vitest'
import type { Porch, PorchEdge, PorchSteps } from '../model/porch'
import { checkedPorch } from './porch-rules'
import {
  SAMPLE_PORCH_LENGTH_MM,
  SAMPLE_STEPS_WIDTH_MM,
  samplePorch,
} from './porch-samples-test-support'
import { LENGTH_TOLERANCE_MM } from '../geometry/tolerance'
import { stepsFittedTo } from './porch-steps-fit'
import { flightAt, onlyFlight, outlineWithSouthLength } from './porch-steps-test-support'

const SHORTER_SOUTH_LENGTH_MM = 2400
const NARROW_SOUTH_LENGTH_MM = 800
const LONGER_SOUTH_LENGTH_MM = 4000
const ROOM_FOR_ONE_SOUTH_LENGTH_MM = 2000
const STEPS_NEAR_START_POSITION_MM = 300
const CLOCKWISE_STEPS_POSITION_MM = 1000
const LEFT_FLIGHT_PAST_START_POSITION_MM = 300
const RIGHT_FLIGHT_OVERLAPPING_POSITION_MM = 1600
const LEFT_FLIGHT_KEPT_POSITION_MM = 2300
const RIGHT_FLIGHT_NEAR_END_POSITION_MM = 3700
const KEPT_FLIGHT_POSITION_MM = 1000

function outlineWithSouthKind(porch: Porch, kind: PorchEdge['kind']): PorchEdge[] {
  return porch.outline.map((edge) => (edge.id === 'south' ? { ...edge, kind } : edge))
}

/** The same porch stored clockwise: edges in reverse order, each running the other way. */
function storedClockwise(porch: Porch, steps: readonly PorchSteps[]): Porch {
  const outline = porch.outline
    .map((edge, index) => ({
      ...edge,
      start: (porch.outline[(index + 1) % porch.outline.length] ?? edge).start,
    }))
    .reverse()
  return { ...porch, outline, steps: [...steps] }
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

    expect(steps).toEqual([
      { ...onlyFlight(porch.steps), position: SHORTER_SOUTH_LENGTH_MM - SAMPLE_STEPS_WIDTH_MM / 2 },
    ])
    expect(() => checkedPorch({ ...porch, outline, steps })).not.toThrow()
  })

  it('narrows a flight that is wider than its shortened edge', () => {
    const porch = samplePorch()
    const outline = outlineWithSouthLength(porch, NARROW_SOUTH_LENGTH_MM)

    const steps = stepsFittedTo(porch, outline)

    expect(steps).toEqual([
      {
        ...onlyFlight(porch.steps),
        position: NARROW_SOUTH_LENGTH_MM / 2,
        width: NARROW_SOUTH_LENGTH_MM,
      },
    ])
  })

  it('moves a flight that passes the start of its edge to end flush with the start', () => {
    const sample = samplePorch()
    const flight = {
      ...onlyFlight(sample.steps),
      position: STEPS_NEAR_START_POSITION_MM,
    }
    const porch = samplePorch({ steps: [flight] })
    const outline = outlineWithSouthLength(porch, LONGER_SOUTH_LENGTH_MM)

    expect(stepsFittedTo(porch, outline)).toEqual([
      { ...flight, position: SAMPLE_STEPS_WIDTH_MM / 2 },
    ])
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

  it('measures a flight along the counterclockwise edge when the porch is stored clockwise', () => {
    const sample = samplePorch()
    const flight = flightAt(sample, 'front-steps', CLOCKWISE_STEPS_POSITION_MM)
    const porch = storedClockwise(sample, [flight])

    const steps = stepsFittedTo(porch, sample.outline)

    expect(steps).toEqual([
      { ...flight, position: SAMPLE_PORCH_LENGTH_MM - CLOCKWISE_STEPS_POSITION_MM },
    ])
  })

  it('pushes a flight along its edge to start where the flight before it ends', () => {
    const sample = samplePorch()
    const left = flightAt(sample, 'left-steps', LEFT_FLIGHT_PAST_START_POSITION_MM)
    const right = flightAt(sample, 'right-steps', RIGHT_FLIGHT_OVERLAPPING_POSITION_MM)
    const porch = samplePorch({ steps: [left, right] })
    const outline = outlineWithSouthLength(porch, LONGER_SOUTH_LENGTH_MM)

    const steps = stepsFittedTo(porch, outline)

    expect(steps).toEqual([
      { ...left, position: SAMPLE_STEPS_WIDTH_MM / 2 },
      { ...right, position: SAMPLE_STEPS_WIDTH_MM * 1.5 },
    ])
    expect(() => checkedPorch({ ...porch, outline, steps })).not.toThrow()
  })

  it('slides a flight back toward the start so the flight after it fits flush with the end', () => {
    const sample = samplePorch()
    const left = flightAt(sample, 'left-steps', LEFT_FLIGHT_KEPT_POSITION_MM)
    const right = flightAt(sample, 'right-steps', RIGHT_FLIGHT_NEAR_END_POSITION_MM)
    const porch = samplePorch({ steps: [left, right] })
    const outline = outlineWithSouthLength(porch, LONGER_SOUTH_LENGTH_MM)

    const steps = stepsFittedTo(porch, outline)

    expect(steps).toEqual([
      { ...left, position: LONGER_SOUTH_LENGTH_MM - SAMPLE_STEPS_WIDTH_MM * 1.5 },
      { ...right, position: LONGER_SOUTH_LENGTH_MM - SAMPLE_STEPS_WIDTH_MM / 2 },
    ])
    expect(() => checkedPorch({ ...porch, outline, steps })).not.toThrow()
  })

  it('drops the last flight of an edge shorter than the widths of its flights together', () => {
    const sample = samplePorch()
    const left = flightAt(sample, 'left-steps', LEFT_FLIGHT_KEPT_POSITION_MM)
    const right = flightAt(sample, 'right-steps', RIGHT_FLIGHT_NEAR_END_POSITION_MM)
    const porch = samplePorch({ steps: [left, right] })
    const outline = outlineWithSouthLength(porch, ROOM_FOR_ONE_SOUTH_LENGTH_MM)

    const steps = stepsFittedTo(porch, outline)

    expect(steps).toEqual([
      { ...left, position: ROOM_FOR_ONE_SOUTH_LENGTH_MM - SAMPLE_STEPS_WIDTH_MM / 2 },
    ])
    expect(() => checkedPorch({ ...porch, outline, steps })).not.toThrow()
  })

  it('returns a new array when one flight moves and another is kept', () => {
    const sample = samplePorch()
    const kept = flightAt(sample, 'kept-steps', KEPT_FLIGHT_POSITION_MM)
    const moved = flightAt(sample, 'moved-steps', RIGHT_FLIGHT_NEAR_END_POSITION_MM)
    const porch = samplePorch({ steps: [kept, moved] })

    const steps = stepsFittedTo(porch, outlineWithSouthLength(porch, LONGER_SOUTH_LENGTH_MM))

    expect(steps).not.toBe(porch.steps)
    expect(steps).toEqual([
      kept,
      { ...moved, position: LONGER_SOUTH_LENGTH_MM - SAMPLE_STEPS_WIDTH_MM / 2 },
    ])
    expect(steps[0]).toBe(kept)
  })
})

describe('stepsFittedTo outline winding and degenerate edges', () => {
  it('gives the same positions for a clockwise outline as for a counterclockwise one', () => {
    const porch = samplePorch()
    const counterclockwise = outlineWithSouthLength(porch, SHORTER_SOUTH_LENGTH_MM)
    const clockwise = storedClockwise({ ...porch, outline: counterclockwise }, []).outline

    expect(stepsFittedTo(porch, clockwise)).toEqual(stepsFittedTo(porch, counterclockwise))
    expect(onlyFlight(stepsFittedTo(porch, clockwise)).position).toBe(
      SHORTER_SOUTH_LENGTH_MM - SAMPLE_STEPS_WIDTH_MM / 2,
    )
  })

  it('drops a flight on an edge that is now zero length', () => {
    const porch = samplePorch()
    const outline = outlineWithSouthLength(porch, 0)

    expect(stepsFittedTo(porch, outline)).toEqual([])
  })

  it('drops a flight on an edge exactly as long as the length tolerance', () => {
    const porch = samplePorch()
    const outline = outlineWithSouthLength(porch, LENGTH_TOLERANCE_MM)

    expect(stepsFittedTo(porch, outline)).toEqual([])
  })

  it('keeps a flight, narrowed, on an edge just longer than the length tolerance', () => {
    const porch = samplePorch()
    const outline = outlineWithSouthLength(porch, LENGTH_TOLERANCE_MM * 2)

    expect(onlyFlight(stepsFittedTo(porch, outline)).width).toBeCloseTo(LENGTH_TOLERANCE_MM * 2)
  })
})
