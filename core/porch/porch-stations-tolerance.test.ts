import { describe, expect, it } from 'vitest'
import { LENGTH_TOLERANCE_MM } from '../geometry/tolerance'
import type { Porch } from '../model/porch'
import type { Point } from '../model/types'
import { createPorch } from './create-porch'
import { samplePorch } from './porch-samples-test-support'
import { porchColumnPositions, porchEdgeStations, type PorchEdgeStations } from './porch-stations'

const POSITION_DIGITS = -Math.log10(LENGTH_TOLERANCE_MM)
const SAMPLE_FIRST_STATION_MM = 150
const SAMPLE_LAST_STATION_MM = 5850
const SAMPLE_PIER_WIDTH_MM = 300
const FLIGHT_WIDTH_MM = 1200
const NARROW_FLIGHT_WIDTH_MM = 600
const SLIVER_MM = 2 * LENGTH_TOLERANCE_MM
const WEST_EDGE_LENGTH_MM = 2400
const SHORT_EDGE_LENGTH_MM = 300 + LENGTH_TOLERANCE_MM
const HALF_SHORT_EDGE_MM = SHORT_EDGE_LENGTH_MM / 2

function edgeOf(porch: Porch, edgeId: string): PorchEdgeStations {
  const entry = porchEdgeStations(porch).find((candidate) => candidate.edgeId === edgeId)
  if (!entry) throw new Error(`the porch has an open ${edgeId} edge`)
  return entry
}

interface Flight {
  position: number
  width: number
}

function withFlight(porch: Porch, edgeId: string, flight: Flight): Porch {
  const [template] = porch.steps
  if (!template) throw new Error('the sample porch has a flight')
  return { ...porch, steps: [{ ...template, ...flight, edgeId }] }
}

function withoutSupports(porch: Porch): Porch {
  const copy = { ...porch }
  delete copy.supports
  return copy
}

function expectXPositions(actual: Point[], expected: number[]): void {
  expect(actual).toHaveLength(expected.length)
  expected.forEach((x, index) => {
    expect(actual.at(index)?.x).toBeCloseTo(x, POSITION_DIGITS)
  })
}

describe('the tolerance of a flight flank next to another station', () => {
  it('keeps a flank whose gap to the first station is a pier width less one length tolerance', () => {
    const flankAtPierWidthLessTolerance =
      SAMPLE_FIRST_STATION_MM + SAMPLE_PIER_WIDTH_MM - LENGTH_TOLERANCE_MM
    const position = 1199.999
    const south = edgeOf(
      withFlight(samplePorch(), 'south', { position, width: FLIGHT_WIDTH_MM }),
      'south',
    )

    expect(south.stations.at(1)?.x).toBeCloseTo(flankAtPierWidthLessTolerance, POSITION_DIGITS)
    expect(south.flightGaps).toEqual([false, true, false, false])
  })

  it('drops a flank exactly one length tolerance from a wall end when no pier flanks it', () => {
    const porch = withFlight(withoutSupports({ ...samplePorch(), wallTie: 'ledger' }), 'west', {
      position: SLIVER_MM,
      width: SLIVER_MM,
    })
    const west = edgeOf(porch, 'west')

    expect(west.atWall).toEqual([true, false, false])
    expect(west.stations.map((station) => station.y)).toEqual([
      WEST_EDGE_LENGTH_MM,
      WEST_EDGE_LENGTH_MM - 3 * LENGTH_TOLERANCE_MM,
      expect.closeTo(50, POSITION_DIGITS),
    ])
  })
})

describe('the tolerance of a flight overlapping a gap between stations', () => {
  it('does not run a flight through a gap whose first station is one length tolerance inside its end', () => {
    // This flight ends at 150.001: a double that is exactly one length tolerance past the first station.
    const south = edgeOf(
      withFlight(samplePorch(), 'south', { position: -149.999, width: NARROW_FLIGHT_WIDTH_MM }),
      'south',
    )

    expect(south.flightGaps).toEqual([false, false, false])
    expectXPositions(south.stations, [150, 2050, 3950, 5850])
  })

  it('does not run a flight through a gap whose last station is one length tolerance inside its start', () => {
    const flightStart = SAMPLE_LAST_STATION_MM - LENGTH_TOLERANCE_MM
    const south = edgeOf(
      withFlight(samplePorch(), 'south', {
        position: flightStart + FLIGHT_WIDTH_MM / 2,
        width: FLIGHT_WIDTH_MM,
      }),
      'south',
    )

    expect(south.flightGaps).toEqual([false, false, false])
    expectXPositions(south.stations, [150, 2050, 3950, 5850])
  })
})

describe('the tolerance of two column positions', () => {
  it('stands one column where two stations are exactly one length tolerance apart', () => {
    const porch = createPorch({
      id: 'porch-sliver',
      edges: [
        { id: 'south', start: { x: 0, y: -HALF_SHORT_EDGE_MM } },
        { id: 'east', start: { x: 6000, y: -HALF_SHORT_EDGE_MM } },
        { id: 'north', start: { x: 6000, y: HALF_SHORT_EDGE_MM } },
        { id: 'west', start: { x: 0, y: HALF_SHORT_EDGE_MM } },
      ],
      deckDrop: 450,
      supports: {
        shape: 'square',
        columnWidth: 150,
        maximumSpacing: 10_000,
        pierHeight: 0,
        pierWidth: SAMPLE_PIER_WIDTH_MM,
      },
    })

    const columns = porchColumnPositions(porch)

    expectXPositions(columns, [150, 5850])
  })
})
