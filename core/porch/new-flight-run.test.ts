import { describe, expect, it } from 'vitest'
import { distance } from '../geometry/point'
import type { Porch } from '../model/porch'
import type { Point } from '../model/types'
import { defined } from './new-flight-preview-test-support'
import { newFlightPreview, newFlightRun } from './new-flight-preview'
import { NEW_PORCH_STEPS_TREAD_DEPTH_MM, type NewFlightPlace } from './new-porch-steps'
import { SAMPLE_PORCH_CONTEXT, samplePorch } from './porch-samples-test-support'

const SAMPLE_TREAD_COUNT = 3
const SAMPLE_RUN_MM = SAMPLE_TREAD_COUNT * NEW_PORCH_STEPS_TREAD_DEPTH_MM
const DECK_ONE_RISER_HIGH_DROP_MM = 1100
const DECK_AT_GRADE_DROP_MM = 1200
const DECK_BELOW_GRADE_DROP_MM = 1500
const DECK_LEVEL_WITH_FLOOR_DROP_MM = 0
const SOUTH_PLACE: NewFlightPlace = { edgeId: 'south', position: 3000 }
const EAST_PLACE: NewFlightPlace = { edgeId: 'east', position: 1200 }
const WEST_PLACE: NewFlightPlace = { edgeId: 'west', position: 600 }

function porchWithDeckDrop(deckDrop: number): Porch {
  return samplePorch({ steps: [], deckDrop })
}

function runOf(porch: Porch): number {
  return newFlightRun(porch, SAMPLE_PORCH_CONTEXT)
}

/** How far the farthest tread corner stands from the line through the flight's span. */
function outwardExtent(porch: Porch, place: NewFlightPlace): number {
  const preview = defined(
    newFlightPreview(porch, place, SAMPLE_PORCH_CONTEXT),
    `a preview at ${place.edgeId}`,
  )
  const [from, to] = preview.span
  const distanceFromLine = (point: Point): number =>
    Math.abs((to.x - from.x) * (from.y - point.y) - (from.x - point.x) * (to.y - from.y)) /
    distance(from, to)
  const corners = preview.derived.treads.flatMap((tread) => tread.corners)
  return Math.max(0, ...corners.map(distanceFromLine))
}

describe('how far a new flight of porch steps reaches out from the deck', () => {
  it('is the treads of the flight times their depth', () => {
    expect(runOf(porchWithDeckDrop(samplePorch().deckDrop))).toBe(SAMPLE_RUN_MM)
  })

  it('is nothing for a flight of one riser, which has no tread', () => {
    expect(runOf(porchWithDeckDrop(DECK_ONE_RISER_HIGH_DROP_MM))).toBe(0)
  })

  it.each([
    ['at the grade', DECK_AT_GRADE_DROP_MM],
    ['below the grade', DECK_BELOW_GRADE_DROP_MM],
  ])('is nothing for a deck %s', (_name, deckDrop) => {
    expect(runOf(porchWithDeckDrop(deckDrop))).toBe(0)
  })

  it('is longer for a higher deck', () => {
    expect(runOf(porchWithDeckDrop(DECK_LEVEL_WITH_FLOOR_DROP_MM))).toBeGreaterThan(SAMPLE_RUN_MM)
  })

  it.each([
    ['the south side', SOUTH_PLACE],
    ['the east side', EAST_PLACE],
    ['the west side', WEST_PLACE],
  ])('is how far the preview of a flight on %s reaches out', (_name, place) => {
    const porch = porchWithDeckDrop(samplePorch().deckDrop)

    expect(outwardExtent(porch, place)).toBeCloseTo(runOf(porch), 1)
  })
})
