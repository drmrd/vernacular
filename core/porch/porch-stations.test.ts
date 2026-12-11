import { describe, expect, it } from 'vitest'
import { LENGTH_TOLERANCE_MM } from '../geometry/tolerance'
import type { Porch, PorchSupports } from '../model/porch'
import type { Point } from '../model/types'
import { createPorch } from './create-porch'
import { samplePorch } from './porch-samples-test-support'
import { porchColumnPositions, porchEdgeStations, type PorchEdgeStations } from './porch-stations'

const POSITION_DIGITS = -Math.log10(LENGTH_TOLERANCE_MM)
const TRIANGLE_SPACING_MM = 10_000
const CLOSE_SPACING_MM = 2000
const FLIGHT_NEAR_START_MM = 600
const TRIANGLE_COLUMN_LINE_MM = 150
const TRIANGLE_LEFT: Point = { x: TRIANGLE_COLUMN_LINE_MM * (1 + Math.SQRT2), y: 150 }
const TRIANGLE_RIGHT: Point = { x: 6000 - TRIANGLE_LEFT.x, y: 150 }
const TRIANGLE_TOP: Point = { x: 3000, y: 3000 - TRIANGLE_COLUMN_LINE_MM * Math.SQRT2 }

function at(x: number, y: number): Point {
  return { x, y }
}

function sortedPoints(points: Point[]): Point[] {
  return [...points].sort((a, b) => a.x - b.x || a.y - b.y)
}

function expectSamePoints(actual: Point[], expected: Point[]): void {
  const actualSorted = sortedPoints(actual)
  const expectedSorted = sortedPoints(expected)
  expect(actualSorted).toHaveLength(expectedSorted.length)
  expectedSorted.forEach((point, index) => {
    expect(actualSorted.at(index)?.x).toBeCloseTo(point.x, POSITION_DIGITS)
    expect(actualSorted.at(index)?.y).toBeCloseTo(point.y, POSITION_DIGITS)
  })
}

function expectPointsInOrder(actual: Point[], expected: Point[]): void {
  expect(actual).toHaveLength(expected.length)
  expected.forEach((point, index) => {
    expect(actual.at(index)?.x).toBeCloseTo(point.x, POSITION_DIGITS)
    expect(actual.at(index)?.y).toBeCloseTo(point.y, POSITION_DIGITS)
  })
}

function entryFor(porch: Porch, edgeId: string): PorchEdgeStations | undefined {
  return porchEdgeStations(porch).find((entry) => entry.edgeId === edgeId)
}

function stationsOn(porch: Porch, edgeId: string): Point[] {
  return entryFor(porch, edgeId)?.stations ?? []
}

function withoutRoof(): Porch {
  const porch = samplePorch()
  delete porch.roof
  return porch
}

function withoutSupports(overrides: Partial<Porch> = {}): Porch {
  const porch = samplePorch(overrides)
  delete porch.supports
  return porch
}

function sampleSupports(): PorchSupports {
  const { supports } = samplePorch()
  if (!supports) throw new Error('the sample porch has supports')
  return supports
}

function withSpacing(maximumSpacing: number, overrides: Partial<Porch> = {}): Porch {
  return samplePorch({ ...overrides, supports: { ...sampleSupports(), maximumSpacing } })
}

const SAMPLE_COLUMNS: Point[] = [
  at(150, 150),
  at(2250, 150),
  at(3750, 150),
  at(5850, 150),
  at(5850, 2250),
  at(150, 2250),
]

describe('porchEdgeStations on the sample', () => {
  it('splits the south edge at the flanks of the flight, on the column line', () => {
    const south = entryFor(samplePorch(), 'south')

    expectPointsInOrder(south?.stations ?? [], [
      at(150, 150),
      at(2250, 150),
      at(3750, 150),
      at(5850, 150),
    ])
    expect(south?.flightGaps).toEqual([false, true, false])
  })

  it('stands a station at each end of the east and west edges, from the edge start', () => {
    expectPointsInOrder(stationsOn(samplePorch(), 'east'), [at(5850, 150), at(5850, 2250)])
    expectPointsInOrder(stationsOn(samplePorch(), 'west'), [at(150, 2250), at(150, 150)])
  })

  it('gives the attached edge no station and marks no station as a wall end', () => {
    const entries = porchEdgeStations(samplePorch())

    expect(stationsOn(samplePorch(), 'north')).toEqual([])
    entries.forEach((entry) => {
      expect(entry.atWall).toHaveLength(entry.stations.length)
      expect(entry.atWall.every((atWall) => !atWall)).toBe(true)
      expect(entry.flightGaps).toHaveLength(Math.max(entry.stations.length - 1, 0))
    })
  })
})

describe('porchColumnPositions on the sample', () => {
  it('gives each of the six columns once', () => {
    expectSamePoints(porchColumnPositions(samplePorch()), SAMPLE_COLUMNS)
  })

  it('gives the same six columns when the porch has no roof', () => {
    expectSamePoints(porchColumnPositions(withoutRoof()), SAMPLE_COLUMNS)
  })
})

describe('porchEdgeStations bays', () => {
  it('adds a column to each gap that is longer than the maximum spacing', () => {
    const porch = withSpacing(CLOSE_SPACING_MM)

    expectSamePoints(porchColumnPositions(porch), [
      ...SAMPLE_COLUMNS,
      at(1200, 150),
      at(4800, 150),
      at(5850, 1200),
      at(150, 1200),
    ])
  })

  it('drops the flank of a flight that falls past the end station of its edge', () => {
    const porch = samplePorch()
    const [flight] = porch.steps
    if (!flight) throw new Error('the sample porch has a flight')
    porch.steps = [{ ...flight, position: FLIGHT_NEAR_START_MM }]
    const south = entryFor(porch, 'south')

    expectPointsInOrder(south?.stations ?? [], [
      at(150, 150),
      at(1350, 150),
      at(3600, 150),
      at(5850, 150),
    ])
    expect(south?.flightGaps).toEqual([true, false, false])
    expectSamePoints(porchColumnPositions(porch), [
      at(150, 150),
      at(1350, 150),
      at(3600, 150),
      at(5850, 150),
      at(5850, 2250),
      at(150, 2250),
    ])
  })

  it('stands one station at each corner of a porch with three open edges', () => {
    const triangle = createPorch({
      id: 'porch-triangle',
      edges: [
        { id: 'a', start: at(0, 0) },
        { id: 'b', start: at(6000, 0) },
        { id: 'c', start: at(3000, 3000) },
      ],
      deckDrop: 450,
      supports: {
        shape: 'square',
        columnWidth: 150,
        maximumSpacing: TRIANGLE_SPACING_MM,
        pierHeight: 0,
        pierWidth: 300,
      },
    })
    const entries = porchEdgeStations(triangle)

    expectPointsInOrder(entries[0]?.stations ?? [], [TRIANGLE_LEFT, TRIANGLE_RIGHT])
    expectPointsInOrder(entries[1]?.stations ?? [], [TRIANGLE_RIGHT, TRIANGLE_TOP])
    expectPointsInOrder(entries[2]?.stations ?? [], [TRIANGLE_TOP, TRIANGLE_LEFT])
    expectSamePoints(porchColumnPositions(triangle), [TRIANGLE_LEFT, TRIANGLE_RIGHT, TRIANGLE_TOP])
  })
})

describe('porchEdgeStations with no supports', () => {
  it('stands the stations on the railing line and gives no column', () => {
    const porch = withoutSupports()

    expectPointsInOrder(stationsOn(porch, 'south'), [
      at(50, 50),
      at(2400, 50),
      at(3600, 50),
      at(5950, 50),
    ])
    expect(porchColumnPositions(porch)).toEqual([])
  })

  it('runs an open edge to the wall end of a ledger tie on the railing line', () => {
    const porch = withoutSupports({ wallTie: 'ledger' })

    expectPointsInOrder(stationsOn(porch, 'east'), [at(5950, 50), at(5950, 2400)])
  })
})

describe('porchEdgeStations with a ledger tie', () => {
  const ledgerPorch = () => samplePorch({ wallTie: 'ledger' })

  it('ends the east and west edges at wall ends where the open edge meets the house', () => {
    const east = entryFor(ledgerPorch(), 'east')
    const west = entryFor(ledgerPorch(), 'west')

    expectPointsInOrder(east?.stations ?? [], [at(5850, 150), at(5850, 2400)])
    expect(east?.atWall).toEqual([false, true])
    expectPointsInOrder(west?.stations ?? [], [at(150, 2400), at(150, 150)])
    expect(west?.atWall).toEqual([true, false])
  })

  it('leaves the south edge as it is on the sample', () => {
    expectPointsInOrder(stationsOn(ledgerPorch(), 'south'), [
      at(150, 150),
      at(2250, 150),
      at(3750, 150),
      at(5850, 150),
    ])
  })

  it('stands no column on the wall line', () => {
    const columns = porchColumnPositions(ledgerPorch())

    expectSamePoints(columns, [at(150, 150), at(2250, 150), at(3750, 150), at(5850, 150)])
    expect(columns.some((column) => column.y === 2400)).toBe(false)
  })

  it('divides the gap to a wall end into bays, with a column at the middle', () => {
    const porch = withSpacing(CLOSE_SPACING_MM, { wallTie: 'ledger' })

    expectPointsInOrder(stationsOn(porch, 'east'), [at(5850, 150), at(5850, 1275), at(5850, 2400)])
    expect(
      porchColumnPositions(porch).some((c) => Math.abs(c.y - 1275) < LENGTH_TOLERANCE_MM),
    ).toBe(true)
  })

  it('puts columns only between the two wall ends of a recessed porch', () => {
    const recessed = createPorch({
      id: 'porch-recessed',
      edges: [
        { id: 'south', start: at(0, 0) },
        { id: 'east', start: at(6000, 0), kind: 'attached' },
        { id: 'north', start: at(6000, 2400), kind: 'attached' },
        { id: 'west', start: at(0, 2400), kind: 'attached' },
      ],
      deckDrop: 450,
      wallTie: 'ledger',
      supports: sampleSupports(),
    })
    const south = entryFor(recessed, 'south')

    expectPointsInOrder(south?.stations ?? [], [
      at(0, 150),
      at(2000, 150),
      at(4000, 150),
      at(6000, 150),
    ])
    expect(south?.atWall).toEqual([true, false, false, true])
    expectSamePoints(porchColumnPositions(recessed), [at(2000, 150), at(4000, 150)])
  })
})
