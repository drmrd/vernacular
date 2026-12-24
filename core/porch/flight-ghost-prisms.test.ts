import { describe, expect, it } from 'vitest'
import { distance } from '../geometry/point'
import { polygonArea } from '../geometry/polygon'
import type { Porch } from '../model/porch'
import type { Point } from '../model/types'
import type { GhostPrism } from '../scene/placement-ghost'
import { flightCandidate, type FlightAim, type FlightCandidate } from './flight-candidate'
import { flightGhostPrisms } from './flight-ghost-prisms'
import { defined } from './new-flight-preview-test-support'
import type { PorchContext } from './porch-levels'
import { SAMPLE_PORCH_CONTEXT, samplePorch } from './porch-samples-test-support'

const GRADE_MM = SAMPLE_PORCH_CONTEXT.gradeElevation
const SNAP_RADIUS_MM = 60
const NEAR_THE_EAST_SIDE: Point = { x: 6030, y: 1200 }
const BEYOND_THE_EAST_SIDE: Point = { x: 8000, y: 1200 }
const LIFT_MM = 300
const FLOOR_ELEVATION_MM = 3000
const RAISED_CONTEXT: PorchContext = {
  floor: { ...SAMPLE_PORCH_CONTEXT.floor, elevation: FLOOR_ELEVATION_MM },
  gradeElevation: GRADE_MM + FLOOR_ELEVATION_MM,
}
const DECK_ONE_RISER_HIGH_DROP_MM = 1100
const DECK_AT_THE_GRADE_DROP_MM = 1200
const PLATE_MAXIMUM_THICKNESS_MM = 100
const TREAD_COUNT = 3
const PRECISION = 3
const OUTSIDE_SLACK_MM = 1

function emptyPorch(overrides: Partial<Porch> = {}): Porch {
  return samplePorch({ steps: [], ...overrides })
}

function candidateAt(
  porch: Porch,
  point: Point,
  options: { lift?: number; context?: PorchContext } = {},
): FlightCandidate {
  const { lift = 0, context = SAMPLE_PORCH_CONTEXT } = options
  const aim: FlightAim = { point, snapRadiusMm: SNAP_RADIUS_MM, lift }
  return defined(flightCandidate(porch, aim, context), 'a flight candidate')
}

function treadsOf(candidate: FlightCandidate) {
  const derived = candidate.kind === 'snapped' ? candidate.preview.derived : candidate.derived
  return derived.treads
}

describe('the prisms of the 3D ghost of a candidate flight of porch steps', () => {
  it('gives one prism for each tread of a snapped flight, from the grade to the tread top', () => {
    const candidate = candidateAt(emptyPorch(), NEAR_THE_EAST_SIDE)

    const prisms = flightGhostPrisms(candidate, SAMPLE_PORCH_CONTEXT)

    expect(candidate.kind).toBe('snapped')
    const treads = treadsOf(candidate)
    expect(prisms).toHaveLength(TREAD_COUNT)
    expect(prisms.map((prism) => prism.footprint)).toEqual(treads.map((tread) => tread.corners))
    expect(prisms.map((prism) => prism.bottom)).toEqual(treads.map(() => GRADE_MM))
    expect(prisms.map((prism) => prism.top)).toEqual(treads.map((tread) => tread.top))
  })

  it('winds the footprint of every tread counterclockwise', () => {
    const prisms = flightGhostPrisms(
      candidateAt(emptyPorch(), NEAR_THE_EAST_SIDE),
      SAMPLE_PORCH_CONTEXT,
    )

    expect(prisms.length).toBeGreaterThan(0)
    for (const prism of prisms) expect(polygonArea(prism.footprint)).toBeGreaterThan(0)
  })

  it('moves a floating flight with its tread corners and raises it by its lift', () => {
    const porch = emptyPorch()
    const snapped = flightGhostPrisms(candidateAt(porch, NEAR_THE_EAST_SIDE), SAMPLE_PORCH_CONTEXT)

    const candidate = candidateAt(porch, BEYOND_THE_EAST_SIDE, { lift: LIFT_MM })
    const prisms = flightGhostPrisms(candidate, SAMPLE_PORCH_CONTEXT)

    expect(candidate.kind).toBe('floating')
    const treads = treadsOf(candidate)
    expect(prisms.map((prism) => prism.footprint)).toEqual(treads.map((tread) => tread.corners))
    expect(prisms.map((prism) => prism.bottom)).toEqual(snapped.map(() => GRADE_MM + LIFT_MM))
    expect(prisms.map((prism) => prism.top)).toEqual(snapped.map((prism) => prism.top + LIFT_MM))
  })

  it('stands as high above the sea as the floor is, for the same flight', () => {
    const porch = emptyPorch()
    const low = flightGhostPrisms(candidateAt(porch, NEAR_THE_EAST_SIDE), SAMPLE_PORCH_CONTEXT)

    const candidate = candidateAt(porch, NEAR_THE_EAST_SIDE, { context: RAISED_CONTEXT })
    const high = flightGhostPrisms(candidate, RAISED_CONTEXT)

    expect(high.map((prism) => prism.footprint)).toEqual(low.map((prism) => prism.footprint))
    expect(high.map((prism) => prism.bottom)).toEqual(
      low.map((prism) => prism.bottom + FLOOR_ELEVATION_MM),
    )
    expect(high.map((prism) => prism.top)).toEqual(
      low.map((prism) => prism.top + FLOOR_ELEVATION_MM),
    )
  })
})

/** The extent of a plate's footprint along the span and across it, with the nearest gap to the span line. */
function plateExtent(plate: GhostPrism, [from, to]: readonly [Point, Point]) {
  const length = distance(from, to)
  const along = { x: (to.x - from.x) / length, y: (to.y - from.y) / length }
  const across = plate.footprint.map(
    (point) => (point.y - from.y) * along.x - (point.x - from.x) * along.y,
  )
  const lengthwise = plate.footprint.map(
    (point) => (point.x - from.x) * along.x + (point.y - from.y) * along.y,
  )
  return {
    length,
    from: Math.min(...lengthwise),
    to: Math.max(...lengthwise),
    thickness: Math.max(...across) - Math.min(...across),
    farthest: Math.max(...across.map(Math.abs)),
    outermost: Math.min(...across),
    innermost: Math.max(...across),
  }
}

describe('the 3D ghost of a flight with no tread', () => {
  const oneRiser = (): Porch => emptyPorch({ deckDrop: DECK_ONE_RISER_HIGH_DROP_MM })

  it('is one thin plate across the span, from the grade to the top of the deck', () => {
    const candidate = candidateAt(oneRiser(), NEAR_THE_EAST_SIDE)

    const prisms = flightGhostPrisms(candidate, SAMPLE_PORCH_CONTEXT)

    expect(candidate.kind).toBe('snapped')
    const plate = defined(prisms[0], 'a plate')
    expect(prisms).toHaveLength(1)
    expect(plate.bottom).toBe(GRADE_MM)
    expect(plate.top).toBe(-DECK_ONE_RISER_HIGH_DROP_MM)
    const span = candidate.kind === 'snapped' ? candidate.preview.span : candidate.span
    const extent = plateExtent(plate, span)
    expect(extent.from).toBeCloseTo(0, PRECISION)
    expect(extent.to).toBeCloseTo(extent.length, PRECISION)
    expect(extent.thickness).toBeGreaterThan(0)
    expect(extent.thickness).toBeLessThanOrEqual(PLATE_MAXIMUM_THICKNESS_MM)
    expect(extent.farthest).toBeLessThanOrEqual(PLATE_MAXIMUM_THICKNESS_MM)
  })

  it('stands outside the deck, on the side of the span away from the porch', () => {
    const candidate = candidateAt(oneRiser(), NEAR_THE_EAST_SIDE)
    const plate = defined(flightGhostPrisms(candidate, SAMPLE_PORCH_CONTEXT)[0], 'a plate')
    const span = candidate.kind === 'snapped' ? candidate.preview.span : candidate.span

    const extent = plateExtent(plate, span)

    expect(extent.innermost).toBeLessThanOrEqual(OUTSIDE_SLACK_MM)
    expect(extent.outermost).toBeLessThan(-OUTSIDE_SLACK_MM)
  })

  it('winds its footprint counterclockwise, like the footprint of a tread', () => {
    const candidate = candidateAt(oneRiser(), NEAR_THE_EAST_SIDE)

    const plate = defined(flightGhostPrisms(candidate, SAMPLE_PORCH_CONTEXT)[0], 'a plate')

    expect(polygonArea(plate.footprint)).toBeGreaterThan(0)
  })

  it('is a floating plate raised by the lift and moved to the span of the floating flight', () => {
    const candidate = candidateAt(oneRiser(), BEYOND_THE_EAST_SIDE, { lift: LIFT_MM })

    const prisms = flightGhostPrisms(candidate, SAMPLE_PORCH_CONTEXT)

    expect(candidate.kind).toBe('floating')
    const plate = defined(prisms[0], 'a plate')
    expect(prisms).toHaveLength(1)
    expect(plate.bottom).toBe(GRADE_MM + LIFT_MM)
    expect(plate.top).toBe(-DECK_ONE_RISER_HIGH_DROP_MM + LIFT_MM)
    const span = candidate.kind === 'floating' ? candidate.span : candidate.preview.span
    const extent = plateExtent(plate, span)
    expect(extent.from).toBeCloseTo(0, PRECISION)
    expect(extent.to).toBeCloseTo(extent.length, PRECISION)
  })

  it('stands as high as the floor is', () => {
    const candidate = candidateAt(oneRiser(), NEAR_THE_EAST_SIDE, { context: RAISED_CONTEXT })

    const plate = defined(flightGhostPrisms(candidate, RAISED_CONTEXT)[0], 'a plate')

    expect(plate.bottom).toBe(GRADE_MM + FLOOR_ELEVATION_MM)
    expect(plate.top).toBe(-DECK_ONE_RISER_HIGH_DROP_MM + FLOOR_ELEVATION_MM)
  })

  it('is nothing for a deck at the grade', () => {
    const porch = emptyPorch({ deckDrop: DECK_AT_THE_GRADE_DROP_MM })
    const candidate = candidateAt(porch, NEAR_THE_EAST_SIDE)

    expect(flightGhostPrisms(candidate, SAMPLE_PORCH_CONTEXT)).toEqual([])
  })
})
