import { describe, expect, it } from 'vitest'
import { finishRegionProblems } from '../index'
import type {
  FaceSpan,
  FinishRegion,
  FinishRegionPart,
  OutlineCorner,
} from '../model/finish-regions'
import {
  LEFT,
  OUTSIDE,
  alongSpans,
  atCenter,
  bandPart,
  coverLines,
  fromBottom,
  fromMiddle,
  fromTop,
  houseInput,
  leftRecord,
  rightRecord,
  side,
} from './finish-region-covers-test-support'

const SOUND = side('south', 'left')
const GONE = side('attic', 'left')
const OUTDOORS = side('south', 'right')
const NEXT_ROOM = side('east', 'left')

/** A region with a frieze on the west wall and then a wainscot along the spans. */
function panels(...spans: FaceSpan[]): FinishRegion {
  const frieze = bandPart({
    run: alongSpans(side('west', 'left')),
    bottom: fromTop(300),
    top: fromTop(0),
  })
  const wainscot = bandPart({ run: alongSpans(...spans), top: fromBottom(900) })
  return { id: 'panels', scope: LEFT, parts: [frieze, wainscot] }
}

const NOT_IN_SCOPE = { regionId: 'panels', partIndex: 1, problem: 'wall-not-in-scope' }

describe('a span that names a wall side outside the scope', () => {
  it('is skipped, and the other spans and parts still cover', () => {
    const input = houseInput({ regions: [panels(GONE, OUTDOORS, NEXT_ROOM, SOUND)] })

    expect(coverLines(input)).toEqual([
      'south left panels: 50 to 2950 at 0 to 900',
      'west left panels: 50 to 3950 at 2100 to 2400',
    ])
  })

  it.each([
    ['a wall that is not there', GONE],
    ['a side that faces outdoors', OUTDOORS],
    ['a side that faces the next room', NEXT_ROOM],
  ])('is a problem of its part for %s', (_, face) => {
    const input = houseInput({ regions: [panels(SOUND, face)] })

    expect(finishRegionProblems(input)).toEqual([NOT_IN_SCOPE])
  })

  it('gives one problem for a part with several of them', () => {
    const input = houseInput({ regions: [panels(GONE, OUTDOORS, SOUND)] })

    expect(finishRegionProblems(input)).toEqual([NOT_IN_SCOPE])
  })
})

describe('a region whose walls are all in its scope', () => {
  it('has no problem', () => {
    const input = houseInput({ regions: [panels(SOUND)] })

    expect(finishRegionProblems(input)).toEqual([])
  })

  it('has no problem when its run excepts a wall that is not there', () => {
    const run = { kind: 'all' as const, except: [GONE] }
    const region: FinishRegion = { id: 'panels', scope: LEFT, parts: [bandPart({ run })] }

    const input = houseInput({ regions: [region] })

    expect(finishRegionProblems(input)).toEqual([])
    expect(coverLines(input)).toHaveLength(4)
  })
})

const UPSTAIRS = { kind: 'story-exterior', floorId: 'upper' } as const

describe('a region whose scope is not on this story', () => {
  it('has no problem for the outside of another story', () => {
    const run = alongSpans(side('upper-south', 'right'))
    const region: FinishRegion = { id: 'belt', scope: UPSTAIRS, parts: [bandPart({ run })] }

    expect(finishRegionProblems(houseInput({ regions: [region] }))).toEqual([])
  })

  it.each([
    [
      'binds to no room',
      {
        boundary: [{ wallId: 'gone-south' }, { wallId: 'gone-east' }],
        anchor: { x: 20_000, y: 20_000 },
      },
    ],
    ['belongs to another story', { floorId: 'upper' }],
  ])('has no problem when its room record %s', (_, details) => {
    const away = leftRecord({ id: 'away-room', ...details })
    const scope = { kind: 'room' as const, roomRecordId: 'away-room' }
    const records = [leftRecord(), rightRecord(), away]

    const input = houseInput({ records, regions: [{ ...panels(GONE), scope }] })

    expect(finishRegionProblems(input)).toEqual([])
  })
})

describe('a region of this story whose only listed wall is not there', () => {
  it.each([
    ['of a room', LEFT],
    ['of the outside', OUTSIDE],
  ])('is a problem of its part for a region %s', (_, scope) => {
    const run = alongSpans(GONE)
    const region: FinishRegion = { id: 'panel', scope, parts: [bandPart({ run })] }

    const problems = finishRegionProblems(houseInput({ regions: [region] }))

    expect(problems).toEqual([{ regionId: 'panel', partIndex: 0, problem: 'wall-not-in-scope' }])
  })
})

const floorCorner = (from: 'start' | 'center' | 'end'): OutlineCorner => ({
  along: { from, mm: 0 },
  up: fromBottom(0),
})
const topCorner = (from: 'start' | 'center' | 'end'): OutlineCorner => ({
  along: { from, mm: 0 },
  up: fromTop(0),
})
const MIDDLE: OutlineCorner = { along: atCenter(0), up: fromMiddle(0) }
const TRIANGLE = [floorCorner('start'), floorCorner('end'), topCorner('start')]
const BOW_TIE = [floorCorner('start'), topCorner('end'), floorCorner('end'), topCorner('start')]

/** A region with a sound wainscot on the west wall and then an outline on one wall side. */
function shaped(corners: readonly OutlineCorner[], face = SOUND): FinishRegion {
  const wainscot = bandPart({ run: alongSpans(side('west', 'left')) })
  const shape: FinishRegionPart = { kind: 'outline', ...face, corners }
  return { id: 'panels', scope: LEFT, parts: [wainscot, shape] }
}

const WAINSCOT_ONLY = ['west left panels: 50 to 3950 at 0 to 900']

describe('an outline that draws nothing', () => {
  it.each([
    ['crosses itself', BOW_TIE],
    [
      'touches itself in a corner',
      [
        floorCorner('start'),
        MIDDLE,
        floorCorner('end'),
        topCorner('end'),
        MIDDLE,
        topCorner('start'),
      ],
    ],
    [
      'has a corner on another edge',
      [
        floorCorner('start'),
        floorCorner('end'),
        topCorner('end'),
        floorCorner('center'),
        topCorner('start'),
      ],
    ],
    ['has its corners on one line', [floorCorner('start'), MIDDLE, topCorner('end')]],
    [
      'runs back along its own edge',
      [floorCorner('start'), floorCorner('end'), floorCorner('center'), topCorner('center')],
    ],
  ])('is a problem of its part when it %s', (_, corners) => {
    const input = houseInput({ regions: [shaped(corners)] })

    expect(coverLines(input)).toEqual(WAINSCOT_ONLY)
    expect(finishRegionProblems(input)).toEqual([
      { regionId: 'panels', partIndex: 1, problem: 'outline-crosses-itself' },
    ])
  })

  it('is a problem of its part when it has two corners', () => {
    const input = houseInput({ regions: [shaped([floorCorner('start'), topCorner('end')])] })

    expect(coverLines(input)).toEqual(WAINSCOT_ONLY)
    expect(finishRegionProblems(input)).toEqual([
      { regionId: 'panels', partIndex: 1, problem: 'too-few-corners' },
    ])
  })

  it.each([
    ['a wall that is not there', GONE],
    ['a side that faces outdoors', OUTDOORS],
    ['a side that faces the next room', NEXT_ROOM],
  ])('is a problem of its part when it lies on %s', (_, face) => {
    const input = houseInput({ regions: [shaped(TRIANGLE, face)] })

    expect(coverLines(input)).toEqual(WAINSCOT_ONLY)
    expect(finishRegionProblems(input)).toEqual([NOT_IN_SCOPE])
  })

  it('is no problem of this story when its region is outside another one', () => {
    const region = { ...shaped(BOW_TIE, side('upper-south', 'right')), scope: UPSTAIRS }

    expect(finishRegionProblems(houseInput({ regions: [region] }))).toEqual([])
  })
})
