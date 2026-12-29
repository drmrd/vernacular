import { describe, expect, it } from 'vitest'
import { finishRegionProblems } from '../index'
import type { FinishRegion, FinishRegionPart } from '../model/finish-regions'
import {
  border,
  ceiling,
  ceilingPieces,
  expectFilled,
  pointOn,
  recordOf,
  rect,
} from './finish-region-ceiling-covers-test-support'
import {
  LEFT,
  OUTSIDE,
  alongSpans,
  atCenter,
  atEnd,
  atStart,
  houseInput,
  side,
} from './finish-region-covers-test-support'
import { HOUSE_WALLS } from './outdoor-faces-test-support'

const SOUTH = side('south', 'left')
const WEST = side('west', 'left')
const GONE = side('attic', 'left')
const OUTDOORS = side('south', 'right')
const NEXT_ROOM = side('east', 'left')

/** A region of the left room with a sound border along the west wall and then another part. */
function withWestBorder(part: FinishRegionPart): FinishRegion {
  return { id: 'panels', scope: LEFT, parts: [border(450, alongSpans(WEST)), part] }
}

const WEST_STRIP = rect([50, 500], [50, 3950])
const NOT_IN_SCOPE = { regionId: 'panels', partIndex: 1, problem: 'wall-not-in-scope' }

const SOUND_POINT = pointOn(SOUTH, atCenter(0))
const lines = (...ends: [typeof SOUND_POINT, typeof SOUND_POINT][]): FinishRegionPart => ({
  kind: 'ceiling-side',
  lines: ends.map(([from, to]) => ({ from, to })),
})

describe('a part of a ceiling that names a wall side outside the room', () => {
  it.each([
    ['a line from a wall that is not there', lines([pointOn(GONE, atCenter(0)), SOUND_POINT])],
    [
      'a line to a side that faces the next room',
      lines([SOUND_POINT, pointOn(NEXT_ROOM, atCenter(0))]),
    ],
    [
      'one sound line and one from a wall that is not there',
      lines(
        [SOUND_POINT, pointOn(side('north', 'left'), atCenter(0))],
        [pointOn(GONE, atCenter(0)), SOUND_POINT],
      ),
    ],
    [
      'an outline with a corner on a side that faces outdoors',
      {
        kind: 'ceiling-outline' as const,
        corners: [
          pointOn(SOUTH, atStart(0)),
          pointOn(SOUTH, atEnd(0)),
          pointOn(OUTDOORS, atCenter(0), 600),
        ],
      },
    ],
  ])('gives no cover and is a problem for %s', (_, part) => {
    const input = houseInput({ regions: [withWestBorder(part)] })

    expectFilled(ceilingPieces(input), WEST_STRIP)
    expect(finishRegionProblems(input)).toEqual([NOT_IN_SCOPE])
  })

  it('skips the span of a border on a wall that is not there, and is a problem', () => {
    const part = border(450, alongSpans(GONE, SOUTH))
    const region: FinishRegion = { id: 'panels', scope: LEFT, parts: [part] }
    const input = houseInput({ regions: [region] })

    expectFilled(ceilingPieces(input), rect([50, 2950], [50, 500]))
    expect(finishRegionProblems(input)).toEqual([{ ...NOT_IN_SCOPE, partIndex: 0 }])
  })
})

describe('a ceiling where there is none', () => {
  it('has no cover in a room that is open to the sky', () => {
    const records = [recordOf(HOUSE_WALLS, { purpose: 'courtyard' })]
    const input = houseInput({ walls: HOUSE_WALLS, records, regions: [ceiling(border())] })

    expect(ceilingPieces(input)).toEqual([])
  })

  const south = pointOn(OUTDOORS, atStart(0), 600)
  const north = pointOn(side('north', 'right'), atStart(0), 600)

  it.each([
    ['a border', border()],
    ['a side of a line', lines([south, north])],
    [
      'an outline',
      {
        kind: 'ceiling-outline' as const,
        corners: [south, north, pointOn(side('west', 'right'), atCenter(0), 600)],
      },
    ],
  ])('has no cover outdoors and is a problem of its part for %s', (_, part) => {
    const region: FinishRegion = { id: 'panels', scope: OUTSIDE, parts: [part] }
    const input = houseInput({ regions: [region] })

    expect(ceilingPieces(input)).toEqual([])
    expect(finishRegionProblems(input)).toEqual([
      { regionId: 'panels', partIndex: 0, problem: 'no-ceiling-outside' },
    ])
  })
})
