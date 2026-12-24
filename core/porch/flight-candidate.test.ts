import { describe, expect, it } from 'vitest'
import { distance, midpoint } from '../geometry/point'
import type { Porch } from '../model/porch'
import type { Point } from '../model/types'
import {
  candidateFlight,
  flightCandidate,
  type FlightAim,
  type FlightCandidate,
} from './flight-candidate'
import { newFlightPreview, newFlightRun } from './new-flight-preview'
import {
  defined,
  expectPointNear,
  expectPointsNear,
  lowestTreadFoot,
  withoutStepsId,
} from './new-flight-preview-test-support'
import type { NewFlightPlace } from './new-porch-steps'
import { openEdgeAt } from './open-edge-at'
import {
  clockwiseForm,
  porchWithNoRoomForAFlight,
  SAMPLE_PORCH_CONTEXT,
  sampleFlight,
  samplePorch,
} from './porch-samples-test-support'

type FloatingCandidate = Extract<FlightCandidate, { kind: 'floating' }>
type SnappedCandidate = Extract<FlightCandidate, { kind: 'snapped' }>

interface FloatingSetting {
  readonly porch: Porch
  readonly place: NewFlightPlace
  readonly aim: Point
}

const SNAP_RADIUS_MM = 60
const LARGER_SNAP_RADIUS_MM = 160
const SAMPLE_RUN_MM = 840
const REACH_MM = SNAP_RADIUS_MM + SAMPLE_RUN_MM
const EAST_EDGE_X_MM = 6000
const EAST_MIDDLE_Y_MM = 1200
const EAST_MIDDLE: NewFlightPlace = { edgeId: 'east', position: EAST_MIDDLE_Y_MM }
const SOUTH_FLIGHT_X_MM = 1500
const SOUTH_PLACE: NewFlightPlace = { edgeId: 'south', position: SOUTH_FLIGHT_X_MM }
const SOUTH_FLIGHT_COUNT = 5
const FLIGHT_WIDTH_MM = 1200
const DECK_ONE_RISER_HIGH_DROP_MM = 1100
const NEAR_THE_NORTH_EAST_CORNER: Point = { x: 5800, y: 2350 }
const OUTSIDE_THE_SOUTH_SIDE: Point = { x: SOUTH_FLIGHT_X_MM, y: -2500 }
const OVER_THE_FULL_SOUTH_SIDE: Point = { x: 2500, y: -100 }
const FAR_FROM_EVERY_SIDE: Point = { x: 20000, y: 20000 }
const LIFT_MM = 300
const LIFT_OF_A_SNAPPED_AIM_MM = 500
const ONE_MILLIMETER = 1
const JUMP_SLACK_MM = 2
const NEAR_GAP_MM = 100
const BEYOND_THE_EAST_GAP_MM = 2000
const LARGER_REACH_MM = LARGER_SNAP_RADIUS_MM + SAMPLE_RUN_MM
const WEST_LENGTH_MM = 2400
const SOUTH_LENGTH_MM = 6000
const BEYOND_THE_SOUTH_WEST_CORNER: Point = { x: -1000, y: -1000 }
const BEYOND_THE_SOUTH_EAST_CORNER: Point = { x: 7000, y: -1000 }

function emptyPorch(overrides: Partial<Porch> = {}): Porch {
  return samplePorch({ steps: [], ...overrides })
}

function aimAt(point: Point, snapRadiusMm = SNAP_RADIUS_MM, lift = 0): FlightAim {
  return { point, snapRadiusMm, lift }
}

function eastAt(distanceFromEdge: number, snapRadiusMm = SNAP_RADIUS_MM): FlightAim {
  return aimAt({ x: EAST_EDGE_X_MM + distanceFromEdge, y: EAST_MIDDLE_Y_MM }, snapRadiusMm)
}

function candidateFor(porch: Porch, aim: FlightAim): FlightCandidate {
  return defined(flightCandidate(porch, aim, SAMPLE_PORCH_CONTEXT), 'a flight candidate')
}

function snappedFor(porch: Porch, aim: FlightAim): SnappedCandidate {
  const candidate = candidateFor(porch, aim)
  if (candidate.kind !== 'snapped') throw new Error('Expected a snapped candidate')
  return candidate
}

function floatingFor(porch: Porch, aim: FlightAim): FloatingCandidate {
  const candidate = candidateFor(porch, aim)
  if (candidate.kind !== 'floating') throw new Error('Expected a floating candidate')
  return candidate
}

function previewAt(
  porch: Porch,
  place: NewFlightPlace,
): NonNullable<ReturnType<typeof newFlightPreview>> {
  return defined(newFlightPreview(porch, place, SAMPLE_PORCH_CONTEXT), 'a flight preview')
}

function translation(from: Point, to: Point): Point {
  return { x: to.x - from.x, y: to.y - from.y }
}

function moved(point: Point, by: Point): Point {
  return { x: point.x + by.x, y: point.y + by.y }
}

function southSideFullOfFlights(): Porch {
  return samplePorch({
    steps: Array.from({ length: SOUTH_FLIGHT_COUNT }, (_, slot) =>
      sampleFlight(`south-steps-${slot}`, 'south', FLIGHT_WIDTH_MM * slot + FLIGHT_WIDTH_MM / 2),
    ),
  })
}

/** The floating flight is the preview at the place, turned and moved so its foot is at the aim. */
function expectFloatingAsThePreviewMovedTo(
  candidate: FloatingCandidate,
  { porch, place, aim }: FloatingSetting,
): void {
  const preview = previewAt(porch, place)
  const by = translation(lowestTreadFoot(preview.derived), aim)
  expect(candidate.derived.riserCount).toBe(preview.derived.riserCount)
  expect(candidate.derived.riserHeight).toBe(preview.derived.riserHeight)
  expect(candidate.derived.treads.map((tread) => tread.top)).toEqual(
    preview.derived.treads.map((tread) => tread.top),
  )
  expectPointsNear(
    candidate.derived.treads.flatMap((tread) => tread.corners),
    preview.derived.treads.flatMap((tread) => tread.corners.map((corner) => moved(corner, by))),
  )
  expectPointsNear(candidate.span, [moved(preview.span[0], by), moved(preview.span[1], by)])
  expectPointNear(lowestTreadFoot(candidate.derived), aim)
}

describe('the candidate flight of an aim near the open sides of a porch', () => {
  it('snaps to the open side in reach, as the flight a placement there would add', () => {
    const porch = emptyPorch()
    const aim = eastAt(NEAR_GAP_MM)

    const candidate = snappedFor(porch, aim)

    expect(candidate.place).toEqual(openEdgeAt(porch, aim.point, REACH_MM))
    expect(candidate.place).toEqual(EAST_MIDDLE)
    const expected = previewAt(porch, candidate.place)
    expect(withoutStepsId({ ...candidate.preview.derived })).toEqual(
      withoutStepsId(expected.derived),
    )
    expect({ ...candidate.preview.flight, id: '' }).toEqual({ ...expected.flight, id: '' })
    expectPointsNear(candidate.preview.span, expected.span)
  })

  it.each([
    ['outside the deck', 1],
    ['inside the deck', -1],
  ])('snaps 1 mm inside the reach and floats 1 mm beyond it, %s', (_name, side) => {
    const porch = emptyPorch()
    const at = (gap: number): FlightAim =>
      aimAt({ x: EAST_EDGE_X_MM + side * gap, y: EAST_MIDDLE_Y_MM })

    expect(candidateFor(porch, at(REACH_MM - ONE_MILLIMETER)).kind).toBe('snapped')
    expect(candidateFor(porch, at(REACH_MM + ONE_MILLIMETER)).kind).toBe('floating')
  })

  it('reaches as much farther as the snap radius is larger', () => {
    const porch = emptyPorch()
    const gap = REACH_MM + (LARGER_SNAP_RADIUS_MM - SNAP_RADIUS_MM) / 2

    expect(candidateFor(porch, eastAt(gap, SNAP_RADIUS_MM)).kind).toBe('floating')
    expect(candidateFor(porch, eastAt(gap, LARGER_SNAP_RADIUS_MM)).kind).toBe('snapped')
    const beyondTheLargerReach = eastAt(LARGER_REACH_MM + ONE_MILLIMETER, LARGER_SNAP_RADIUS_MM)
    expect(candidateFor(porch, beyondTheLargerReach).kind).toBe('floating')
  })

  it('floats with its foot at the aim, turned as the flight of the nearest open side', () => {
    const porch = emptyPorch()
    const beyondTheEast = aimAt({ x: EAST_EDGE_X_MM + BEYOND_THE_EAST_GAP_MM, y: EAST_MIDDLE_Y_MM })
    const beyondTheSouth = aimAt(OUTSIDE_THE_SOUTH_SIDE)

    expectFloatingAsThePreviewMovedTo(floatingFor(porch, beyondTheEast), {
      porch,
      place: EAST_MIDDLE,
      aim: beyondTheEast.point,
    })
    expectFloatingAsThePreviewMovedTo(floatingFor(porch, beyondTheSouth), {
      porch,
      place: SOUTH_PLACE,
      aim: beyondTheSouth.point,
    })
  })

  it('floats with the middle of its span at the aim when the flight has no tread', () => {
    const porch = emptyPorch({ deckDrop: DECK_ONE_RISER_HIGH_DROP_MM })
    const aim = aimAt({ x: EAST_EDGE_X_MM + BEYOND_THE_EAST_GAP_MM, y: EAST_MIDDLE_Y_MM })

    const candidate = floatingFor(porch, aim)

    expect(newFlightRun(porch, SAMPLE_PORCH_CONTEXT)).toBe(0)
    expect(candidate.derived.treads).toEqual([])
    expectPointNear(midpoint(candidate.span[0], candidate.span[1]), aim.point)
    expect(distance(candidate.span[0], candidate.span[1])).toBeCloseTo(FLIGHT_WIDTH_MM, 0)
  })

  it('keeps the lift of the aim when floating, and has none when snapped', () => {
    const porch = emptyPorch()
    const floating = candidateFor(porch, { ...eastAt(REACH_MM * 2), lift: LIFT_MM })
    const snapped = snappedFor(porch, { ...eastAt(NEAR_GAP_MM), lift: LIFT_OF_A_SNAPPED_AIM_MM })

    expect(floating.kind).toBe('floating')
    expect(candidateFlight(floating).lift).toBe(LIFT_MM)
    const drawn = candidateFlight(snapped)
    expect(drawn.lift).toBe(0)
    expect(withoutStepsId({ ...drawn.derived })).toEqual(withoutStepsId(snapped.preview.derived))
    expectPointsNear(drawn.span, snapped.preview.span)
  })

  it.each([
    ['south-west', BEYOND_THE_SOUTH_WEST_CORNER, { edgeId: 'west', position: WEST_LENGTH_MM }],
    ['south-east', BEYOND_THE_SOUTH_EAST_CORNER, { edgeId: 'south', position: SOUTH_LENGTH_MM }],
  ])(
    'floats beyond the %s corner as the flight of the open side that ends there',
    (_corner, point, place) => {
      const porch = emptyPorch()
      const aim = aimAt(point)

      expectFloatingAsThePreviewMovedTo(floatingFor(porch, aim), { porch, place, aim: aim.point })
    },
  )

  it('floats when an attached edge is nearer the aim than any open edge', () => {
    const porch = emptyPorch()
    const aim = aimAt(NEAR_THE_NORTH_EAST_CORNER)

    const candidate = floatingFor(porch, aim)

    expectPointNear(lowestTreadFoot(candidate.derived), aim.point)
  })

  it('floats over an open edge whose flights leave no room, beside a side with room', () => {
    const porch = southSideFullOfFlights()
    const aim = aimAt(OVER_THE_FULL_SOUTH_SIDE)

    const candidate = floatingFor(porch, aim)

    expectPointNear(lowestTreadFoot(candidate.derived), aim.point)
  })

  it('is nothing for a porch with no open edge that has room', () => {
    const porch = porchWithNoRoomForAFlight()

    expect(
      flightCandidate(porch, aimAt(OUTSIDE_THE_SOUTH_SIDE), SAMPLE_PORCH_CONTEXT),
    ).toBeUndefined()
    expect(flightCandidate(porch, aimAt(FAR_FROM_EVERY_SIDE), SAMPLE_PORCH_CONTEXT)).toBeUndefined()
  })

  it('moves the foot of the flight by no more than the snap radius when the aim crosses the reach', () => {
    const porch = emptyPorch()
    const justIn = candidateFlight(candidateFor(porch, eastAt(REACH_MM)))
    const justOut = candidateFlight(candidateFor(porch, eastAt(REACH_MM + ONE_MILLIMETER)))

    const jump = distance(lowestTreadFoot(justIn.derived), lowestTreadFoot(justOut.derived))

    expect(jump).toBeLessThanOrEqual(SNAP_RADIUS_MM + JUMP_SLACK_MM)
  })

  it('is the same candidate for a porch stored clockwise', () => {
    const snappingAim = eastAt(NEAR_GAP_MM)
    const floatingAim = aimAt(OUTSIDE_THE_SOUTH_SIDE)

    for (const aim of [snappingAim, floatingAim]) {
      const counterclockwise = candidateFlight(candidateFor(emptyPorch(), aim))
      const clockwise = candidateFlight(candidateFor(clockwiseForm(emptyPorch()), aim))

      expect(withoutStepsId({ ...clockwise.derived })).toEqual(
        withoutStepsId({ ...counterclockwise.derived }),
      )
      expectPointsNear(clockwise.span, counterclockwise.span)
      expect(clockwise.lift).toBe(counterclockwise.lift)
    }
  })
})
