import { describe, expect, it } from 'vitest'
import type { Porch } from '../model/porch'
import type { Point } from '../model/types'
import { newFlightPreview } from './new-flight-preview'
import { withNewPorchSteps, type NewFlightPlace } from './new-porch-steps'
import { defined, expectPointsNear, withoutStepsId } from './new-flight-preview-test-support'
import { wrapAroundPorch } from './porch-inside-corner-samples-test-support'
import { porchLevels } from './porch-levels'
import {
  clockwiseForm,
  porchWithNoRoomForAFlight,
  SAMPLE_PORCH_CONTEXT,
  samplePorch,
} from './porch-samples-test-support'
import { porchFlights } from './porch-steps'

const SOUTH_MIDDLE: NewFlightPlace = { edgeId: 'south', position: 3000 }
const SAMPLE_RISER_COUNT = 4
const SAMPLE_TREAD_COUNT = 3
const FLIGHT_WIDTH_MM = 1200
const HALF_WIDTH_MM = FLIGHT_WIDTH_MM / 2
const FLIGHT_RUN_MM = 840
const DECK_AT_GRADE_DROP_MM = 1200
const DECK_ONE_RISER_HIGH_DROP_MM = 1100
const PLACE_OVER_SAMPLE_FLIGHT_MM = 3200
const SAMPLE_FLIGHT_END_MM = 3600
const FLUSH_AFTER_SAMPLE_FLIGHT_MM = 4200
const FLUSH_BEFORE_SAMPLE_FLIGHT_MM = 1800
const SAMPLE_FLIGHT_START_MM = 2400
const SHALLOW_DEPTH_MM = 1000
const WRAP_AROUND_DEPTH_MM = 2000
const SHORT_END_EDGE_Y_MM = 6000
const SHORT_END_TREAD_FAR_Y_MM = 6840

function emptyPorch(overrides: Partial<Porch> = {}): Porch {
  return samplePorch({ steps: [], ...overrides })
}

function previewAt(porch: Porch, place: NewFlightPlace): ReturnType<typeof newFlightPreview> {
  return newFlightPreview(porch, place, SAMPLE_PORCH_CONTEXT)
}

function definedPreview(
  porch: Porch,
  place: NewFlightPlace,
): NonNullable<ReturnType<typeof previewAt>> {
  return defined(previewAt(porch, place), `a flight preview at ${place.edgeId}`)
}

/** The wrap-around sample made shallower, so the short end of each arm is shorter than a flight. */
function shallowWrapAroundPorch(): Porch {
  const porch = wrapAroundPorch()
  const shallow = (value: number): number =>
    value === -WRAP_AROUND_DEPTH_MM ? -SHALLOW_DEPTH_MM : value
  return {
    ...porch,
    outline: porch.outline.map((edge) => ({
      ...edge,
      start: { x: shallow(edge.start.x), y: shallow(edge.start.y) },
    })),
  }
}

function spanXRange(span: readonly [Point, Point]): { from: number; to: number } {
  return { from: Math.min(span[0].x, span[1].x), to: Math.max(span[0].x, span[1].x) }
}

describe('the preview of a new flight of porch steps at a place', () => {
  it('is the flight a placement adds, derived down to the ground, with its span on the deck edge', () => {
    const porch = emptyPorch()

    const preview = definedPreview(porch, SOUTH_MIDDLE)

    const added = defined(
      withNewPorchSteps(porch, SOUTH_MIDDLE)?.at(-1),
      'the flight a placement adds',
    )
    expect({ ...preview.flight, id: '' }).toEqual({ ...added, id: '' })
    expect(preview.derived.stepsId).toBe(preview.flight.id)
    expect(preview.derived).toEqual(
      porchFlights(
        { ...porch, steps: [preview.flight] },
        porchLevels(porch, SAMPLE_PORCH_CONTEXT),
      )[0],
    )
    expect(preview.derived.riserCount).toBe(SAMPLE_RISER_COUNT)
    expect(preview.derived.treads).toHaveLength(SAMPLE_TREAD_COUNT)
    const outerCorners = defined(preview.derived.treads.at(-1), 'a last tread').corners.slice(1, 3)
    expectPointsNear(outerCorners, [
      { x: SOUTH_MIDDLE.position - HALF_WIDTH_MM, y: -FLIGHT_RUN_MM },
      { x: SOUTH_MIDDLE.position + HALF_WIDTH_MM, y: -FLIGHT_RUN_MM },
    ])
    expectPointsNear(preview.span, [
      { x: SOUTH_MIDDLE.position - HALF_WIDTH_MM, y: 0 },
      { x: SOUTH_MIDDLE.position + HALF_WIDTH_MM, y: 0 },
    ])
  })

  it('puts a flight placed over a flight already on the edge flush beside it, then fills the gaps', () => {
    const porch = samplePorch()

    const second = definedPreview(porch, { edgeId: 'south', position: PLACE_OVER_SAMPLE_FLIGHT_MM })
    const crowded = { ...porch, steps: [...porch.steps, second.flight] }
    const third = definedPreview(crowded, {
      edgeId: 'south',
      position: PLACE_OVER_SAMPLE_FLIGHT_MM,
    })

    expect(second.flight).toMatchObject({ edgeId: 'south', position: FLUSH_AFTER_SAMPLE_FLIGHT_MM })
    expect(spanXRange(second.span).from).toBeGreaterThanOrEqual(SAMPLE_FLIGHT_END_MM)
    expect(third.flight).toMatchObject({ edgeId: 'south', position: FLUSH_BEFORE_SAMPLE_FLIGHT_MM })
    expect(spanXRange(third.span).to).toBeLessThanOrEqual(SAMPLE_FLIGHT_START_MM)
  })

  it('gives a span and no tread for a deck at the grade, and one riser and no tread for a deck one riser high', () => {
    const atGrade = definedPreview(emptyPorch({ deckDrop: DECK_AT_GRADE_DROP_MM }), SOUTH_MIDDLE)
    const oneRiser = definedPreview(
      emptyPorch({ deckDrop: DECK_ONE_RISER_HIGH_DROP_MM }),
      SOUTH_MIDDLE,
    )

    expect(atGrade.derived.riserCount).toBe(0)
    expect(atGrade.derived.treads).toEqual([])
    expect(oneRiser.derived.riserCount).toBe(1)
    expect(oneRiser.derived.treads).toEqual([])
    for (const { span } of [atGrade, oneRiser]) {
      expectPointsNear(span, [
        { x: SOUTH_MIDDLE.position - HALF_WIDTH_MM, y: 0 },
        { x: SOUTH_MIDDLE.position + HALF_WIDTH_MM, y: 0 },
      ])
    }
  })

  it.each([
    ['an attached edge', emptyPorch(), { edgeId: 'north', position: 3000 }],
    ['an unknown edge', emptyPorch(), { edgeId: 'nowhere', position: 3000 }],
    ['an edge with no gap left', porchWithNoRoomForAFlight(), SOUTH_MIDDLE],
  ])('gives nothing for a place on %s', (_name, porch, place) => {
    expect(previewAt(porch, place)).toBeUndefined()
  })

  it('gives the same preview for a porch stored clockwise as for one stored counterclockwise', () => {
    const place = { edgeId: 'south', position: 1500 }

    const counterclockwise = definedPreview(emptyPorch(), place)
    const clockwise = definedPreview(clockwiseForm(emptyPorch()), place)

    expect({ ...clockwise.flight, id: '' }).toEqual({ ...counterclockwise.flight, id: '' })
    expect(withoutStepsId(clockwise.derived)).toEqual(withoutStepsId(counterclockwise.derived))
    expectPointsNear(clockwise.span, counterclockwise.span)
  })

  it('narrows the flight on the short end of a wrap-around porch arm to that edge', () => {
    const porch = shallowWrapAroundPorch()

    const preview = definedPreview(porch, { edgeId: 'north-end', position: SHALLOW_DEPTH_MM / 2 })

    expect(preview.flight).toMatchObject({ edgeId: 'north-end', width: SHALLOW_DEPTH_MM })
    expect(preview.derived.treads).toHaveLength(SAMPLE_TREAD_COUNT)
    const outerCorners = defined(preview.derived.treads.at(-1), 'a last tread').corners.slice(1, 3)
    expectPointsNear(outerCorners, [
      { x: 0, y: SHORT_END_TREAD_FAR_Y_MM },
      { x: -SHALLOW_DEPTH_MM, y: SHORT_END_TREAD_FAR_Y_MM },
    ])
    expectPointsNear(preview.span, [
      { x: 0, y: SHORT_END_EDGE_Y_MM },
      { x: -SHALLOW_DEPTH_MM, y: SHORT_END_EDGE_Y_MM },
    ])
  })
})
