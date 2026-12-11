import { describe, expect, it } from 'vitest'
import { LENGTH_TOLERANCE_MM } from '../geometry/tolerance'
import type { Porch } from '../model/porch'
import type { Point } from '../model/types'
import { samplePorch } from './porch-samples-test-support'
import { porchEdgeStations, type PorchEdgeStations } from './porch-stations'

const POSITION_DIGITS = -Math.log10(LENGTH_TOLERANCE_MM)
const FLIGHT_WIDTH_MM = 1200
const NARROW_FLIGHT_WIDTH_MM = 600
const ONE_BAY_PER_GAP_MM = 1000
const TWO_BAYS_PER_GAP_MM = 2000
const NO_BAYS_MM = 6000

interface Flight {
  position: number
  width: number
}

function at(x: number): Point {
  return { x, y: 150 }
}

function expectPointsInOrder(actual: Point[], expected: Point[]): void {
  expect(actual).toHaveLength(expected.length)
  expected.forEach((point, index) => {
    expect(actual.at(index)?.x).toBeCloseTo(point.x, POSITION_DIGITS)
    expect(actual.at(index)?.y).toBeCloseTo(point.y, POSITION_DIGITS)
  })
}

function southOf(porch: Porch): PorchEdgeStations {
  const south = porchEdgeStations(porch).find((entry) => entry.edgeId === 'south')
  if (!south) throw new Error('the sample porch has a south edge')
  return south
}

function withSouthFlights(flights: Flight[], overrides: Partial<Porch> = {}): Porch {
  const porch = samplePorch(overrides)
  const [template] = porch.steps
  if (!template) throw new Error('the sample porch has a flight')
  porch.steps = flights.map((flight, index) => ({ ...template, ...flight, id: `flight-${index}` }))
  return porch
}

function withSpacing(porch: Porch, maximumSpacing: number): Porch {
  if (!porch.supports) throw new Error('the sample porch has supports')
  return { ...porch, supports: { ...porch.supports, maximumSpacing } }
}

function southWithFlight(position: number): PorchEdgeStations {
  return southOf(withSouthFlights([{ position, width: FLIGHT_WIDTH_MM }]))
}

describe('the flight gaps of a porch edge', () => {
  it('keeps the gap a flight runs through as one gap however long it is', () => {
    const porch = withSpacing(samplePorch(), ONE_BAY_PER_GAP_MM)
    const south = southOf(porch)

    expectPointsInOrder(south.stations, [150, 850, 1550, 2250, 3750, 4450, 5150, 5850].map(at))
    expect(south.flightGaps).toEqual([false, false, false, true, false, false, false])
  })

  it('splits the gaps either side of a flight into bays and flags only the flight gap', () => {
    const south = southOf(withSpacing(samplePorch(), TWO_BAYS_PER_GAP_MM))

    expectPointsInOrder(south.stations, [150, 1200, 2250, 3750, 4800, 5850].map(at))
    expect(south.flightGaps).toEqual([false, false, true, false, false])
  })

  it('lists the flanks of several flights in order along the edge', () => {
    const south = southOf(
      withSouthFlights([
        { position: 4500, width: NARROW_FLIGHT_WIDTH_MM },
        { position: 1000, width: NARROW_FLIGHT_WIDTH_MM },
      ]),
    )

    expectPointsInOrder(south.stations, [150, 550, 1450, 2750, 4050, 4950, 5850].map(at))
    expect(south.flightGaps).toEqual([false, true, false, false, true, false])
  })

  it('flags only the gap spanned by the flight when no pier flanks it', () => {
    const porch = withSouthFlights([{ position: 3000, width: FLIGHT_WIDTH_MM }])
    delete porch.supports
    const south = southOf(porch)

    expect(south.stations.map((station) => station.x)).toEqual([50, 2400, 3600, 5950])
    expect(south.flightGaps).toEqual([false, true, false])
  })

  it('stands no second station where a flight side meets the first station and no pier flanks it', () => {
    const porch = withSouthFlights([{ position: 650, width: FLIGHT_WIDTH_MM }])
    delete porch.supports
    const south = southOf(porch)

    expect(south.stations.map((station) => station.x)).toEqual([50, 1250, 5950])
    expect(south.flightGaps).toEqual([true, false])
  })
})

describe('the flanks of a flight near an end of its edge', () => {
  it('drops a flank closer to the first station than one pier width', () => {
    const south = southWithFlight(1000)

    expectPointsInOrder(south.stations, [150, 1750, 3800, 5850].map(at))
    expect(south.flightGaps).toEqual([true, false, false])
  })

  it('drops a flank closer to the last station than one pier width', () => {
    const south = southWithFlight(5000)

    expectPointsInOrder(south.stations, [150, 2200, 4250, 5850].map(at))
    expect(south.flightGaps).toEqual([false, false, true])
  })

  it('keeps a flank exactly one pier width from the last station', () => {
    const south = southWithFlight(4800)

    expectPointsInOrder(south.stations, [150, 2100, 4050, 5550, 5850].map(at))
    expect(south.flightGaps).toEqual([false, false, true, false])
  })

  it('keeps a flank exactly one pier width from the first station', () => {
    const south = southWithFlight(1200)

    expectPointsInOrder(south.stations, [150, 450, 1950, 3900, 5850].map(at))
    expect(south.flightGaps).toEqual([false, true, false, false])
  })
})

describe('the flanks of two flights standing close together', () => {
  it('drops the inner flanks and joins the stretch between the flights into one flight gap', () => {
    const porch = withSouthFlights([
      { position: 1600, width: FLIGHT_WIDTH_MM },
      { position: 3000, width: FLIGHT_WIDTH_MM },
    ])
    const south = southOf(withSpacing(porch, NO_BAYS_MM))

    expectPointsInOrder(south.stations, [150, 850, 3750, 5850].map(at))
    expect(south.flightGaps).toEqual([false, true, false])
  })

  it('shares one pier between two flights exactly one pier width apart', () => {
    const porch = withSouthFlights([
      { position: 1600, width: FLIGHT_WIDTH_MM },
      { position: 3100, width: FLIGHT_WIDTH_MM },
    ])
    const south = southOf(withSpacing(porch, NO_BAYS_MM))

    expectPointsInOrder(south.stations, [150, 850, 2350, 3850, 5850].map(at))
    expect(south.flightGaps).toEqual([false, true, true, false])
  })

  it('joins the stretch between two flights one millimeter closer than one pier width', () => {
    const porch = withSouthFlights([
      { position: 1600, width: FLIGHT_WIDTH_MM },
      { position: 3099, width: FLIGHT_WIDTH_MM },
    ])
    const south = southOf(withSpacing(porch, NO_BAYS_MM))

    expectPointsInOrder(south.stations, [150, 850, 3849, 5850].map(at))
    expect(south.flightGaps).toEqual([false, true, false])
  })
})
