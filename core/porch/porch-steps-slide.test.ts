import { describe, expect, it } from 'vitest'
import { checkedPorch } from './porch-rules'
import { SAMPLE_STEPS_WIDTH_MM, samplePorch } from './porch-samples-test-support'
import { stepsFittedTo } from './porch-steps-fit'
import { flightAt, outlineWithSouthLength } from './porch-steps-test-support'

const SOUTH_LENGTH_MM = 4000
const ROOM_FOR_ONE_SOUTH_LENGTH_MM = 1500
const FLIGHT_MM = SAMPLE_STEPS_WIDTH_MM
const IMPERIAL_SOUTH_LENGTH_MM = 2032.7
const IMPERIAL_FIRST_WIDTH_MM = 914.4
const IMPERIAL_SECOND_WIDTH_MM = 1066.8
const IMPERIAL_FIRST_POSITION_MM = 481.1
const IMPERIAL_SECOND_POSITION_MM = 724.8

describe('stepsFittedTo flights on one edge', () => {
  it('ripples a push through three flights that each start before the one ahead ends', () => {
    const sample = samplePorch()
    const first = flightAt(sample, 'first', FLIGHT_MM / 2)
    const second = flightAt(sample, 'second', FLIGHT_MM / 2 + 100)
    const third = flightAt(sample, 'third', FLIGHT_MM / 2 + 200)
    const porch = samplePorch({ steps: [first, second, third] })

    const steps = stepsFittedTo(porch, outlineWithSouthLength(porch, SOUTH_LENGTH_MM))

    expect(steps).toEqual([
      first,
      { ...second, position: FLIGHT_MM * 1.5 },
      { ...third, position: FLIGHT_MM * 2.5 },
    ])
  })

  it('slides a backward move through three flights to end flush with the edge end', () => {
    const sample = samplePorch()
    const first = flightAt(sample, 'first', SOUTH_LENGTH_MM - FLIGHT_MM * 1.0)
    const second = flightAt(sample, 'second', SOUTH_LENGTH_MM - FLIGHT_MM * 0.6)
    const third = flightAt(sample, 'third', SOUTH_LENGTH_MM)
    const porch = samplePorch({ steps: [first, second, third] })

    const steps = stepsFittedTo(porch, outlineWithSouthLength(porch, SOUTH_LENGTH_MM))

    expect(steps).toEqual([
      { ...first, position: SOUTH_LENGTH_MM - FLIGHT_MM * 2.5 },
      { ...second, position: SOUTH_LENGTH_MM - FLIGHT_MM * 1.5 },
      { ...third, position: SOUTH_LENGTH_MM - FLIGHT_MM / 2 },
    ])
  })

  it('drops flights one after another from the end until the edge holds only one', () => {
    const sample = samplePorch()
    const first = flightAt(sample, 'first', FLIGHT_MM / 2)
    const second = flightAt(sample, 'second', FLIGHT_MM / 2 + 100)
    const third = flightAt(sample, 'third', FLIGHT_MM / 2 + 200)
    const porch = samplePorch({ steps: [first, second, third] })

    const steps = stepsFittedTo(porch, outlineWithSouthLength(porch, ROOM_FOR_ONE_SOUTH_LENGTH_MM))

    expect(steps).toEqual([first])
    expect(steps[0]).toBe(first)
  })

  it('keeps the stored order of the flights when it differs from their order along the edge', () => {
    const sample = samplePorch()
    const right = flightAt(sample, 'right', SOUTH_LENGTH_MM - FLIGHT_MM * 0.3)
    const left = flightAt(sample, 'left', SOUTH_LENGTH_MM - FLIGHT_MM * 1.4)
    const porch = samplePorch({ steps: [right, left] })

    const steps = stepsFittedTo(porch, outlineWithSouthLength(porch, SOUTH_LENGTH_MM))

    expect(steps).toEqual([
      { ...right, position: SOUTH_LENGTH_MM - FLIGHT_MM / 2 },
      { ...left, position: SOUTH_LENGTH_MM - FLIGHT_MM * 1.5 },
    ])
  })

  it('slides imperial width flights flush on an edge of fractional length into an accepted porch', () => {
    const sample = samplePorch()
    const first = {
      ...flightAt(sample, 'first', IMPERIAL_FIRST_POSITION_MM),
      width: IMPERIAL_FIRST_WIDTH_MM,
    }
    const second = {
      ...flightAt(sample, 'second', IMPERIAL_SECOND_POSITION_MM),
      width: IMPERIAL_SECOND_WIDTH_MM,
    }
    const porch = samplePorch({ steps: [first, second] })
    const outline = outlineWithSouthLength(porch, IMPERIAL_SOUTH_LENGTH_MM)

    const steps = stepsFittedTo(porch, outline)

    expect(steps).toHaveLength(2)
    expect(() => checkedPorch({ ...porch, outline, steps })).not.toThrow()
  })
})
