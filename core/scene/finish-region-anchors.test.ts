import { describe, expect, it } from 'vitest'
import {
  LEFT,
  OUTSIDE,
  RIGHT,
  alongSpans,
  atCenter,
  atEnd,
  atStart,
  band,
  coverLines,
  extentText,
  fromBottom,
  fromMiddle,
  fromTop,
  houseInput,
  houseWallsBetween,
  leftRecord,
  partitioned,
  regionLines,
  rightRecord,
  side,
} from './finish-region-covers-test-support'
import { wall } from './outdoor-faces-test-support'
import type { FaceSpan, FinishRegion, FinishRegionScope } from '../model/finish-regions'
import type { Wall } from '../model/types'

const SOUTH_LEFT = side('south', 'left')

/** The house with a south wall 300 mm thick. */
function thickSouth() {
  const walls = houseWallsBetween().map((each) =>
    each.id === 'south' ? { ...each, thickness: 300 } : each,
  )
  return partitioned(walls)
}

/** The house with its south wall drawn from east to west, so its right side is indoors. */
function turnedSouth() {
  const turned = wall('south', { x: 6000, y: 0 }, { x: 0, y: 0 })
  return partitioned([turned, ...houseWallsBetween().slice(1)])
}

describe('faceExtent', () => {
  it.each([
    { toward: 'the left room', scope: LEFT, which: 'left', stretch: '50 to 2950' },
    { toward: 'the right room', scope: RIGHT, which: 'left', stretch: '3050 to 5950' },
    { toward: 'the outside', scope: OUTSIDE, which: 'right', stretch: '-50 to 6050' },
  ] as const)(
    'gives the visible stretch of the wall toward $toward',
    ({ scope, which, stretch }) => {
      const face = side('south', which)

      expect(extentText(houseInput(), scope, face)).toBe(`${stretch} at 0 to 2400`)
    },
  )

  it.each([
    ['the outer side in a room', LEFT, side('south', 'right')],
    ['a wall of the other room', LEFT, side('east', 'left')],
    ['a wall that is not there', LEFT, side('attic', 'left')],
    ['an inner side outside', OUTSIDE, side('south', 'left')],
  ])('gives nothing for %s', (_, scope, face) => {
    expect(extentText(houseInput(), scope, face)).toBe('none')
  })

  it('ends a face at the face of a thicker wall that it meets', () => {
    const input = houseInput({ walls: thickSouth() })

    expect(extentText(input, LEFT, side('west', 'left'))).toBe('50 to 3850 at 0 to 2400')
  })

  it.each([
    { toward: 'the left room', scope: LEFT, which: 'right', stretch: '3050 to 5950' },
    { toward: 'the right room', scope: RIGHT, which: 'right', stretch: '50 to 2950' },
    { toward: 'the outside', scope: OUTSIDE, which: 'left', stretch: '-50 to 6050' },
  ] as const)(
    'counts from the start of a wall drawn the other way, toward $toward',
    ({ scope, which, stretch }) => {
      const input = houseInput({ walls: turnedSouth() })

      expect(extentText(input, scope, side('south', which))).toBe(`${stretch} at 0 to 2400`)
    },
  )
})

/** The house with a south wall 300 mm thick, and more walls in its left room. */
function thickSouthAnd(...more: Wall[]) {
  return houseInput({ walls: [...thickSouth(), ...more] })
}

describe('a face inside a thicker wall', () => {
  it.each(['left', 'right'] as const)(
    'gives nothing for the %s side of a stub that ends inside the wall',
    (which) => {
      const input = thickSouthAnd(wall('stub', { x: 1500, y: 0 }, { x: 1500, y: 100 }))

      expect(extentText(input, LEFT, side('stub', which))).toBe('none')
      expect(extentText(input, OUTSIDE, side('stub', which))).toBe('none')
    },
  )

  it('does not widen the extent of a side that shows further on', () => {
    const input = thickSouthAnd(
      wall('stub', { x: 1500, y: 0 }, { x: 1500, y: 2000 }),
      wall('cross', { x: 1500, y: 150 }, { x: 2200, y: 150 }),
    )

    expect(extentText(input, LEFT, side('stub', 'right'))).toBe('200 to 2000 at 0 to 2400')
  })
})

/** The stretches of one band from 0 to 900 along the listed span. */
function spanLines(
  scope: FinishRegionScope,
  span: FaceSpan,
  ends: { westX?: number; eastX?: number } = {},
): string[] {
  const walls = partitioned(houseWallsBetween(ends.westX, ends.eastX))
  const region = band('dado', scope, { run: alongSpans(span) })
  return coverLines(houseInput({ walls, regions: [region] }))
}

describe('a span along a wall', () => {
  it.each([
    [6000, '3900 to 5100'],
    [8000, '4900 to 6100'],
  ])('stays centered in the visible stretch of a house %i mm wide', (eastX, stretch) => {
    const span = { ...SOUTH_LEFT, from: atCenter(-600), to: atCenter(600) }

    expect(spanLines(RIGHT, span, { eastX })).toEqual([`south left dado: ${stretch} at 0 to 900`])
  })

  it.each([
    { corner: 'an inside corner', scope: LEFT, which: 'left', stretch: '50 to 500' },
    { corner: 'an outer corner', scope: OUTSIDE, which: 'right', stretch: '-50 to 400' },
  ] as const)('shows its whole width beside $corner', ({ scope, which, stretch }) => {
    const span = { ...side('south', which), from: atStart(0), to: atStart(450) }

    expect(spanLines(scope, span)).toEqual([`south ${which} dado: ${stretch} at 0 to 900`])
  })

  it.each([
    [0, '2350 to 2950', '50 to 2350'],
    [-1000, '3350 to 3950', '50 to 3350'],
  ])(
    'measures from the end of a wall that starts at %i, on either side of the measure',
    (westX, last, rest) => {
      expect(spanLines(LEFT, { ...SOUTH_LEFT, from: atEnd(600) }, { westX })).toEqual([
        `south left dado: ${last} at 0 to 900`,
      ])
      expect(spanLines(LEFT, { ...SOUTH_LEFT, to: atEnd(600) }, { westX })).toEqual([
        `south left dado: ${rest} at 0 to 900`,
      ])
    },
  )
})

/** The covers on the south wall of the left room, under a room ceiling when one is given. */
function underCeiling(ceilingHeight: number | undefined, ...regions: FinishRegion[]) {
  const details = ceilingHeight === undefined ? {} : { ceilingHeight }
  return houseInput({ records: [leftRecord(details), rightRecord()], regions })
}

const RUN = alongSpans(SOUTH_LEFT)

describe('the heights of a band', () => {
  const frieze = band('frieze', LEFT, { run: RUN, bottom: fromTop(450), top: fromTop(0) })
  const wainscot = band('wainscot', LEFT, { run: RUN })

  it.each([
    { under: 'the walls', ceiling: undefined, levels: '1950 to 2400', top: 2400 },
    { under: 'a lower ceiling', ceiling: 2200, levels: '1750 to 2200', top: 2200 },
    { under: 'a ceiling above the walls', ceiling: 2700, levels: '1950 to 2400', top: 2400 },
  ])('measures down from the top of the room under $under', ({ ceiling, levels, top }) => {
    const input = underCeiling(ceiling, wainscot, frieze)

    expect(coverLines(input)).toEqual([
      `south left frieze: 50 to 2950 at ${levels}`,
      'south left wainscot: 50 to 2950 at 0 to 900',
    ])
    expect(extentText(input, LEFT, SOUTH_LEFT)).toBe(`50 to 2950 at 0 to ${top}`)
  })

  it('keeps the height of the walls outdoors under a lower room ceiling', () => {
    const input = underCeiling(2200)

    expect(extentText(input, OUTSIDE, side('south', 'right'))).toBe('-50 to 6050 at 0 to 2400')
  })

  it.each([
    [undefined, '1050 to 1350'],
    [2200, '950 to 1250'],
  ])('centers a stripe between floor and top under a ceiling of %s', (ceiling, levels) => {
    const heights = { run: RUN, bottom: fromMiddle(-150), top: fromMiddle(150) }

    const input = underCeiling(ceiling, band('stripe', LEFT, heights))

    expect(coverLines(input)).toEqual([`south left stripe: 50 to 2950 at ${levels}`])
  })

  it('is cut at the top of the room', () => {
    const tall = band('tall', LEFT, { run: RUN, top: fromBottom(3000) })

    expect(coverLines(underCeiling(undefined, tall))).toEqual([
      'south left tall: 50 to 2950 at 0 to 2400',
    ])
  })
})

describe('a band with nothing between its limits', () => {
  it.each([
    ['its top is at its bottom', { bottom: fromBottom(900), top: fromBottom(900) }],
    ['its top is below its bottom', { bottom: fromBottom(1000), top: fromBottom(500) }],
    [
      'its span ends where it starts',
      { run: alongSpans({ ...SOUTH_LEFT, from: atStart(1000), to: atStart(1000) }) },
    ],
    [
      'its span ends before it starts',
      { run: alongSpans({ ...SOUTH_LEFT, from: atStart(2000), to: atStart(1000) }) },
    ],
  ])('gives no cover when %s', (_, changes) => {
    const input = houseInput({ regions: [band('empty', LEFT, changes)] })

    expect(coverLines(input)).toEqual([])
    expect(regionLines(input, 'empty')).toEqual([])
  })
})
