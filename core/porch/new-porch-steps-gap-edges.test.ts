import { describe, expect, it } from 'vitest'
import { LENGTH_TOLERANCE_MM } from '../geometry/tolerance'
import type { Porch } from '../model/porch'
import { NEW_PORCH_STEPS_WIDTH_MM, withNewPorchSteps } from './new-porch-steps'
import { sampleFlight, samplePorch } from './porch-samples-test-support'
import { outlineWithSouthLength } from './porch-steps-test-support'

const SOUTH_LENGTH_MM = 2400
const HALF_WIDTH_MM = NEW_PORCH_STEPS_WIDTH_MM / 2
const LEFT_OF_THE_FLIGHT: { edgeId: string; position: number } = { edgeId: 'south', position: 0 }
const WIDE_SOUTH_LENGTH_MM = 6000
const FIRST_FLIGHT_MM = 1000
const SECOND_FLIGHT_MM = 2600
const BETWEEN_THE_FLIGHTS: { edgeId: string; position: number } = {
  edgeId: 'south',
  position: 1800,
}

/** A south edge 2.4 m long with one flight, leaving this much room between the edge start and it. */
function porchWithRoomBeforeTheFlight(room: number): Porch {
  const flight = sampleFlight('flight', 'south', room + HALF_WIDTH_MM)
  const base = samplePorch({ steps: [flight] })
  return { ...base, outline: outlineWithSouthLength(base, SOUTH_LENGTH_MM) }
}

function porchWithTwoFlightsOnALongSouthEdge(): Porch {
  const base = samplePorch({
    steps: [
      sampleFlight('first', 'south', FIRST_FLIGHT_MM),
      sampleFlight('second', 'south', SECOND_FLIGHT_MM),
    ],
  })
  return { ...base, outline: outlineWithSouthLength(base, WIDE_SOUTH_LENGTH_MM) }
}

describe('whether a gap between flights holds one more', () => {
  it.each([
    ['exactly as wide as the flight', NEW_PORCH_STEPS_WIDTH_MM],
    [
      'one length tolerance narrower than the flight',
      NEW_PORCH_STEPS_WIDTH_MM - LENGTH_TOLERANCE_MM,
    ],
  ])('holds a flight in a gap %s', (_name, room) => {
    const porch = porchWithRoomBeforeTheFlight(room)

    expect(withNewPorchSteps(porch, LEFT_OF_THE_FLIGHT)).toBeDefined()
  })

  it('holds no flight in a gap two length tolerances narrower than the flight', () => {
    const porch = porchWithRoomBeforeTheFlight(NEW_PORCH_STEPS_WIDTH_MM - 2 * LENGTH_TOLERANCE_MM)

    expect(withNewPorchSteps(porch, LEFT_OF_THE_FLIGHT)).toBeUndefined()
  })

  it('puts the flight in a gap that holds it, never in a nearer gap that is too small', () => {
    const porch = porchWithTwoFlightsOnALongSouthEdge()

    const added = withNewPorchSteps(porch, BETWEEN_THE_FLIGHTS)?.at(-1)

    expect(added?.edgeId).toBe('south')
    expect(added?.position).toBe(SECOND_FLIGHT_MM + HALF_WIDTH_MM + HALF_WIDTH_MM)
  })
})
