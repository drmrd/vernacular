import { describe, expect, it } from 'vitest'
import { LENGTH_TOLERANCE_MM } from '../geometry/tolerance'
import type { Porch, PorchSteps } from '../model/porch'
import {
  NEW_PORCH_STEPS_TREAD_DEPTH_MM,
  NEW_PORCH_STEPS_WIDTH_MM,
  withNewPorchSteps,
} from './new-porch-steps'
import {
  clockwiseForm,
  porchWithFlightsOnTwoSides,
  porchWithTwoFlightsOnOneSide,
  sampleFlight,
  samplePorch,
  withStartingFlight,
} from './porch-samples-test-support'
import { outlineWithSouthLength } from './porch-steps-test-support'

const SHORT_SOUTH_EDGE_MM = 800
const POSITION_NEAR_START_MM = 200
const POSITION_ON_EXISTING_FLIGHT_MM = 3200
const POSITION_BEFORE_SAMPLE_FLIGHT_MM = 2500
const POSITION_PAST_SAMPLE_FLIGHT_MM = 3500
const POSITION_BETWEEN_FLIGHTS_MM = 3000
const POSITION_NEAR_NEAR_FLIGHT_MM = 2200
const SAMPLE_FLIGHT_CENTER_MM = 3000
const NEW_FLIGHT_FLUSH_BEFORE_SAMPLE_MM = 1800
const NEW_FLIGHT_FLUSH_AFTER_SAMPLE_MM = 4200
const NEW_FLIGHT_FLUSH_AFTER_NEAR_FLIGHT_MM = 2700
const CLOCKWISE_FLIGHT_POSITION_MM = 1000
const COUNTERCLOCKWISE_FLIGHT_POSITION_MM = 5000
const PLACE_ON_WOUND_OUTLINE_MM = 1500
const GAP_JUST_FITTING_FLIGHT_POSITION_MM = NEW_FLIGHT_FLUSH_BEFORE_SAMPLE_MM - LENGTH_TOLERANCE_MM
const CROWDED_FLIGHT_POSITIONS_MM = [1000, 2600, 4200, 5400]

function positionsOf(steps: PorchSteps[] | undefined): number[] {
  return (steps ?? []).map((flight) => flight.position)
}

function emptyPorch(): Porch {
  return samplePorch({ steps: [] })
}

function lastOf(steps: PorchSteps[] | undefined): PorchSteps {
  const added = steps?.at(-1)
  if (added === undefined) throw new Error('Expected a new flight')
  return added
}

describe('withNewPorchSteps with a place', () => {
  it('centers a full-width flight at the place given on that open edge', () => {
    const added = lastOf(withNewPorchSteps(emptyPorch(), { edgeId: 'south', position: 1500 }))

    expect(added).toMatchObject({
      edgeId: 'south',
      position: 1500,
      width: NEW_PORCH_STEPS_WIDTH_MM,
      treadDepth: NEW_PORCH_STEPS_TREAD_DEPTH_MM,
    })
  })

  it('moves a flight placed near the edge start flush with the start', () => {
    const added = lastOf(
      withNewPorchSteps(emptyPorch(), { edgeId: 'south', position: POSITION_NEAR_START_MM }),
    )

    expect(added.position).toBe(NEW_PORCH_STEPS_WIDTH_MM / 2)
  })

  it('makes the flight as wide as an edge shorter than the default width, and centers it', () => {
    const porch = emptyPorch()
    const short = { ...porch, outline: outlineWithSouthLength(porch, SHORT_SOUTH_EDGE_MM) }

    const added = lastOf(withNewPorchSteps(short, { edgeId: 'south', position: 100 }))

    expect(added.width).toBe(SHORT_SOUTH_EDGE_MM)
    expect(added.position).toBe(SHORT_SOUTH_EDGE_MM / 2)
  })

  it('slides the new flight clear of a flight already on the edge', () => {
    const porch = samplePorch()
    const [existing] = porch.steps

    const steps = withNewPorchSteps(porch, {
      edgeId: 'south',
      position: POSITION_ON_EXISTING_FLIGHT_MM,
    })

    expect(steps?.[0]).toEqual(existing)
    const existingEnd = (existing?.position ?? 0) + (existing?.width ?? 0) / 2
    const added = lastOf(steps)
    expect(added.position - added.width / 2).toBeGreaterThanOrEqual(existingEnd)
  })

  it('adds no flight on an attached edge', () => {
    expect(withNewPorchSteps(emptyPorch(), { edgeId: 'north', position: 3000 })).toBeUndefined()
  })

  it('adds no flight on an edge the porch does not have', () => {
    expect(
      withNewPorchSteps(emptyPorch(), { edgeId: 'no-such-edge', position: 3000 }),
    ).toBeUndefined()
  })

  it('gives each new flight a fresh id', () => {
    const at = { edgeId: 'south', position: 1500 }

    const first = lastOf(withNewPorchSteps(emptyPorch(), at))
    const second = lastOf(withNewPorchSteps(emptyPorch(), at))

    expect(first.id).not.toBe(second.id)
  })
})

describe('withNewPorchSteps with a place among flights already on the edge', () => {
  it('leaves a flight already on the edge where it is and puts the new one flush before it', () => {
    const porch = samplePorch()

    const steps = withNewPorchSteps(porch, {
      edgeId: 'south',
      position: POSITION_BEFORE_SAMPLE_FLIGHT_MM,
    })

    expect(steps?.[0]).toBe(porch.steps[0])
    expect(steps).toHaveLength(2)
    expect(lastOf(steps).position).toBe(NEW_FLIGHT_FLUSH_BEFORE_SAMPLE_MM)
  })

  it('puts the new flight flush after an existing one when the place is past its center', () => {
    const porch = samplePorch()

    const steps = withNewPorchSteps(porch, {
      edgeId: 'south',
      position: POSITION_PAST_SAMPLE_FLIGHT_MM,
    })

    expect(steps?.[0]).toBe(porch.steps[0])
    expect(positionsOf(steps)).toEqual([SAMPLE_FLIGHT_CENTER_MM, NEW_FLIGHT_FLUSH_AFTER_SAMPLE_MM])
  })

  it('puts the new flight in the gap between two flights listed out of order along the edge', () => {
    const porch = porchWithTwoFlightsOnOneSide()

    const steps = withNewPorchSteps(porch, {
      edgeId: 'south',
      position: POSITION_BETWEEN_FLIGHTS_MM,
    })

    expect(steps?.slice(0, 2)).toEqual(porch.steps)
    expect(lastOf(steps).position).toBe(POSITION_BETWEEN_FLIGHTS_MM)
  })

  it('moves a new flight asked for beside the nearer flight flush against it, in the gap between', () => {
    const porch = porchWithTwoFlightsOnOneSide()

    const steps = withNewPorchSteps(porch, {
      edgeId: 'south',
      position: POSITION_NEAR_NEAR_FLIGHT_MM,
    })

    expect(steps?.slice(0, 2)).toEqual(porch.steps)
    expect(lastOf(steps).position).toBe(NEW_FLIGHT_FLUSH_AFTER_NEAR_FLIGHT_MM)
  })

  it('ignores flights on other edges when it places the new flight', () => {
    const porch = porchWithFlightsOnTwoSides()

    const steps = withNewPorchSteps(porch, {
      edgeId: 'south',
      position: PLACE_ON_WOUND_OUTLINE_MM,
    })

    expect(steps?.slice(0, 2)).toEqual(porch.steps)
    expect(lastOf(steps)).toMatchObject({ edgeId: 'south', position: PLACE_ON_WOUND_OUTLINE_MM })
  })

  it('adds no flight when no gap on the edge holds one', () => {
    const crowded = samplePorch({
      steps: CROWDED_FLIGHT_POSITIONS_MM.map((position, index) =>
        sampleFlight(`crowded-${index}`, 'south', position),
      ),
    })

    expect(
      withNewPorchSteps(crowded, { edgeId: 'south', position: POSITION_BETWEEN_FLIGHTS_MM }),
    ).toBeUndefined()
  })

  it('measures the place along the counterclockwise outline of a porch stored clockwise', () => {
    const counterclockwise = samplePorch({
      steps: [sampleFlight('front-steps', 'south', COUNTERCLOCKWISE_FLIGHT_POSITION_MM)],
    })
    const clockwise = clockwiseForm(
      samplePorch({
        steps: [sampleFlight('front-steps', 'south', CLOCKWISE_FLIGHT_POSITION_MM)],
      }),
    )
    const place = { edgeId: 'south', position: PLACE_ON_WOUND_OUTLINE_MM }

    const fromClockwise = withNewPorchSteps(clockwise, place)

    expect(positionsOf(fromClockwise)).toEqual([
      COUNTERCLOCKWISE_FLIGHT_POSITION_MM,
      PLACE_ON_WOUND_OUTLINE_MM,
    ])
    expect(positionsOf(fromClockwise)).toEqual(
      positionsOf(withNewPorchSteps(counterclockwise, place)),
    )
  })
})

describe('withNewPorchSteps boundaries and winding', () => {
  it('puts the new flight flush before a flight that is centered exactly at the place given', () => {
    const steps = withNewPorchSteps(samplePorch(), {
      edgeId: 'south',
      position: SAMPLE_FLIGHT_CENTER_MM,
    })

    expect(lastOf(steps).position).toBe(NEW_FLIGHT_FLUSH_BEFORE_SAMPLE_MM)
  })

  it('uses a gap that is as wide as the new flight less the length tolerance', () => {
    const porch = samplePorch({
      steps: [sampleFlight('boundary-steps', 'south', GAP_JUST_FITTING_FLIGHT_POSITION_MM)],
    })

    const steps = withNewPorchSteps(porch, { edgeId: 'south', position: 100 })

    expect(steps).toHaveLength(2)
    expect(lastOf(steps).position).toBeCloseTo(
      NEW_PORCH_STEPS_WIDTH_MM / 2 - LENGTH_TOLERANCE_MM,
      4,
    )
  })

  describe('at the starting place of a porch stored clockwise', () => {
    function clockwiseWithFlightOnSouth(): Porch {
      return clockwiseForm(
        samplePorch({
          steps: [sampleFlight('front-steps', 'south', CLOCKWISE_FLIGHT_POSITION_MM)],
        }),
      )
    }

    it('lists the flights already there in the counterclockwise frame that setPorchSteps expects', () => {
      const steps = withStartingFlight(clockwiseWithFlightOnSouth())

      expect(steps?.[0]?.position).toBe(COUNTERCLOCKWISE_FLIGHT_POSITION_MM)
    })

    it('puts the new flight where it goes on the same porch stored counterclockwise', () => {
      const counterclockwise = samplePorch({
        steps: [sampleFlight('front-steps', 'south', COUNTERCLOCKWISE_FLIGHT_POSITION_MM)],
      })

      const fromClockwise = lastOf(withStartingFlight(clockwiseWithFlightOnSouth()))

      const expected = lastOf(withStartingFlight(counterclockwise))
      expect(fromClockwise).toMatchObject({ edgeId: expected.edgeId, position: expected.position })
    })
  })
})
