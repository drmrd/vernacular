import { describe, expect, it } from 'vitest'
import { DERIVED_COORDINATE_GRID_MM, LENGTH_TOLERANCE_MM } from '../geometry/tolerance'
import type { Porch, PorchSteps } from '../model/porch'
import type { Point } from '../model/types'
import { MAXIMUM_RISER_HEIGHT_MM } from './porch-dimensions'
import { porchLevels } from './porch-levels'
import { porchFlights, type PorchFlight, type PorchTread } from './porch-steps'
import { SAMPLE_PORCH_CONTEXT, samplePorch } from './porch-samples-test-support'

const DECK_TOP_MM = -450
const GRADE_MM = -1200
const SAMPLE_RISER_COUNT = 4
const SAMPLE_RISER_HEIGHT_MM = 187.5
const SAMPLE_TREAD_COUNT = 3
const TREAD_DEPTH_MM = 280
const FLIGHT_FROM_X_MM = 2400
const FLIGHT_TO_X_MM = 3600
const TREAD_TOPS_MM = [-637.5, -825, -1012.5]
const BARELY_TOO_HIGH_RISE_MM = MAXIMUM_RISER_HEIGHT_MM + 1
const BARELY_TOO_HIGH_RISER_HEIGHT_MM = BARELY_TOO_HIGH_RISE_MM / 2
const DECK_ABOVE_GRADE_BELOW_MM = 300
const WEST_FLIGHT_POSITION_MM = 1200
const WEST_FLIGHT_FROM_Y_MM = 600
const WEST_FLIGHT_TO_Y_MM = 1800
const SLANTED_OUTLINE: Porch['outline'] = [
  { id: 'south', start: { x: 0, y: 0 }, kind: 'open' },
  { id: 'slanted', start: { x: 4000, y: 0 }, kind: 'open' },
  { id: 'north', start: { x: 3000, y: 3000 }, kind: 'attached' },
  { id: 'west', start: { x: 0, y: 3000 }, kind: 'open' },
]
const FLIGHT_WIDTH_MM = 1200
// Decimal levels whose rise is meant to be exact but comes out a float error above it.
const DECIMAL_FLOOR_ELEVATION_MM = 1024.4
const DECIMAL_GRADE_ONE_RISER_BELOW_DECK_MM = 384.4
const DECIMAL_GRADE_LEVEL_WITH_DECK_MM = 574.4
const GRID_MULTIPLE_TOLERANCE_MM = 1e-9
const DECIMAL_PLACES = -Math.log10(LENGTH_TOLERANCE_MM)

function flightsFor(
  porch: Porch,
  gradeElevation = GRADE_MM,
  floorElevation = SAMPLE_PORCH_CONTEXT.floor.elevation,
): PorchFlight[] {
  const floor = { ...SAMPLE_PORCH_CONTEXT.floor, elevation: floorElevation }
  const context = { floor, gradeElevation }
  return porchFlights(porch, porchLevels(porch, context))
}

function onlyFlight(
  porch: Porch,
  gradeElevation = GRADE_MM,
  floorElevation = SAMPLE_PORCH_CONTEXT.floor.elevation,
): PorchFlight {
  const [flight, ...others] = flightsFor(porch, gradeElevation, floorElevation)
  if (!flight || others.length > 0) throw new Error('expected exactly one flight')
  return flight
}

function treadAt(flight: PorchFlight, index: number): PorchTread {
  const tread = flight.treads[index]
  if (!tread) throw new Error(`expected a tread at ${index}`)
  return tread
}

function signedArea(corners: Point[]): number {
  return corners.reduce((sum, corner, index) => {
    const next = corners[(index + 1) % corners.length] ?? corner
    return sum + (corner.x * next.y - next.x * corner.y) / 2
  }, 0)
}

function expectCorners(tread: PorchTread, expected: Point[]): void {
  expect(tread.corners).toHaveLength(expected.length)
  expect(signedArea(tread.corners)).toBeGreaterThan(0)
  expected.forEach((point) => {
    const match = tread.corners.find(
      (corner) =>
        Math.abs(corner.x - point.x) < LENGTH_TOLERANCE_MM &&
        Math.abs(corner.y - point.y) < LENGTH_TOLERANCE_MM,
    )
    expect(match, `no corner near (${point.x}, ${point.y})`).toBeDefined()
  })
}

function expectOnGrid(value: number): void {
  const nearestMultiple =
    Math.round(value / DERIVED_COORDINATE_GRID_MM) * DERIVED_COORDINATE_GRID_MM
  expect(Math.abs(value - nearestMultiple)).toBeLessThan(GRID_MULTIPLE_TOLERANCE_MM)
}

function rect(xs: [number, number], ys: [number, number]): Point[] {
  const [fromX, toX] = xs
  const [fromY, toY] = ys
  return [
    { x: fromX, y: fromY },
    { x: toX, y: fromY },
    { x: toX, y: toY },
    { x: fromX, y: toY },
  ]
}

describe('porchFlights', () => {
  it('derives the risers of the sample flight from the deck height above grade', () => {
    const flight = onlyFlight(samplePorch())

    expect(flight.stepsId).toBe('front-steps')
    expect(flight.edgeId).toBe('south')
    expect(flight.riserCount).toBe(SAMPLE_RISER_COUNT)
    expect(flight.riserHeight).toBeCloseTo(SAMPLE_RISER_HEIGHT_MM, DECIMAL_PLACES)
    expect(flight.bottom).toBe(GRADE_MM)
    expect(flight.treads).toHaveLength(SAMPLE_TREAD_COUNT)
  })

  it('lays the treads outward from the deck edge, each one riser lower than the last', () => {
    const treads = onlyFlight(samplePorch()).treads

    treads.forEach((tread, index) => {
      const outward = -TREAD_DEPTH_MM * index
      const farther = -TREAD_DEPTH_MM * (index + 1)
      expectCorners(tread, rect([FLIGHT_FROM_X_MM, FLIGHT_TO_X_MM], [outward, farther]))
      expect(tread.top).toBeCloseTo(TREAD_TOPS_MM[index] ?? Number.NaN, DECIMAL_PLACES)
    })
  })

  it('has one riser and no tread when the rise is exactly the largest riser', () => {
    const flight = onlyFlight(samplePorch(), DECK_TOP_MM - MAXIMUM_RISER_HEIGHT_MM)

    expect(flight.riserCount).toBe(1)
    expect(flight.riserHeight).toBe(MAXIMUM_RISER_HEIGHT_MM)
    expect(flight.treads).toEqual([])
  })

  it('splits a rise just over the largest riser into two equal risers and one tread', () => {
    const flight = onlyFlight(samplePorch(), DECK_TOP_MM - BARELY_TOO_HIGH_RISE_MM)

    expect(flight.riserCount).toBe(2)
    expect(flight.riserHeight).toBeCloseTo(BARELY_TOO_HIGH_RISER_HEIGHT_MM, DECIMAL_PLACES)
    expect(flight.treads).toHaveLength(1)
    expect(treadAt(flight, 0).top).toBeCloseTo(
      DECK_TOP_MM - BARELY_TOO_HIGH_RISER_HEIGHT_MM,
      DECIMAL_PLACES,
    )
  })

  it.each([
    ['level with grade', DECK_TOP_MM],
    ['below grade', DECK_TOP_MM + DECK_ABOVE_GRADE_BELOW_MM],
  ])('has no riser and no tread when the deck is %s', (_label, gradeElevation) => {
    const flight = onlyFlight(samplePorch(), gradeElevation)

    expect(flight.riserCount).toBe(0)
    expect(flight.riserHeight).toBe(0)
    expect(flight.treads).toEqual([])
  })

  it('counts a rise of the largest riser as one riser although decimal levels add a float error', () => {
    const flight = onlyFlight(
      samplePorch(),
      DECIMAL_GRADE_ONE_RISER_BELOW_DECK_MM,
      DECIMAL_FLOOR_ELEVATION_MM,
    )

    expect(flight.riserCount).toBe(1)
    expect(flight.riserHeight).toBeCloseTo(MAXIMUM_RISER_HEIGHT_MM, DECIMAL_PLACES)
    expect(flight.treads).toEqual([])
  })

  it('has no riser when the deck is level with grade up to a float error', () => {
    const flight = onlyFlight(
      samplePorch(),
      DECIMAL_GRADE_LEVEL_WITH_DECK_MM,
      DECIMAL_FLOOR_ELEVATION_MM,
    )

    expect(flight.riserCount).toBe(0)
    expect(flight.riserHeight).toBe(0)
    expect(flight.treads).toEqual([])
  })

  it('has no flight when the porch has no steps', () => {
    expect(flightsFor(samplePorch({ steps: [] }))).toEqual([])
  })

  it('runs the treads out of a side edge in the direction that edge faces', () => {
    const steps: PorchSteps = {
      id: 'side-steps',
      edgeId: 'west',
      position: WEST_FLIGHT_POSITION_MM,
      width: FLIGHT_WIDTH_MM,
      treadDepth: TREAD_DEPTH_MM,
    }
    const flight = onlyFlight(samplePorch({ steps: [steps] }))

    expect(flight.edgeId).toBe('west')
    expectCorners(
      treadAt(flight, 0),
      rect([0, -TREAD_DEPTH_MM], [WEST_FLIGHT_FROM_Y_MM, WEST_FLIGHT_TO_Y_MM]),
    )
  })

  it('runs a flight on a slanted edge out perpendicular to that edge, on the derived grid', () => {
    const steps: PorchSteps = {
      id: 'slanted-steps',
      edgeId: 'slanted',
      position: Math.hypot(1000, 3000) / 2,
      width: FLIGHT_WIDTH_MM,
      treadDepth: TREAD_DEPTH_MM,
    }
    const flight = onlyFlight(samplePorch({ outline: SLANTED_OUTLINE, steps: [steps] }))
    const corners = treadAt(flight, 0).corners
    const edgeLength = Math.hypot(1000, 3000)
    const along = { x: -1000 / edgeLength, y: 3000 / edgeLength }
    const outward = { x: 3000 / edgeLength, y: 1000 / edgeLength }
    const center = { x: 3500, y: 1500 }
    const at = (a: number, o: number): Point => ({
      x: center.x + along.x * a + outward.x * o,
      y: center.y + along.y * a + outward.y * o,
    })
    const half = FLIGHT_WIDTH_MM / 2

    expect(corners).toHaveLength(4)
    expectCorners(treadAt(flight, 0), [
      at(-half, 0),
      at(half, 0),
      at(half, TREAD_DEPTH_MM),
      at(-half, TREAD_DEPTH_MM),
    ])
    corners.forEach((corner) => [corner.x, corner.y].forEach(expectOnGrid))
  })
})
