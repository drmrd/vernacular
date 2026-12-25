import { describe, expect, it } from 'vitest'
import type { Bay } from '../model/bay'
import { facetFaceSpans } from './bay-face-measures'
import { HOUSE_WALL_THICKNESS_MM, southBay } from './bay-house-test-support'
import { sampleBoxBay } from './bay-test-support'

const FRACTION_DIGITS = 2
const CANTED_OFFSET_MM = 31.07
const BOX_OFFSET_MM = 75

type Span = [start: number, end: number]

interface Case {
  name: string
  bay: Bay
  outer: Span[]
  inner: Span[]
}

/**
 * Each face of a facet starts and ends past or short of its centerline ends, by the offset where
 * it meets the host wall or the next facet. A 45 degree side meets the host 31.07 mm in from its
 * end, and a box side 75 mm in; the front reaches the same amount past its ends at the outer face.
 */
const CASES: Case[] = [
  {
    name: 'a canted bay with 45 degree sides',
    // Centerline lengths: sides 848.53, front 1200.
    bay: southBay(),
    outer: [
      [31.07, 879.59],
      [-31.07, 1231.07],
      [-31.07, 817.46],
    ],
    inner: [
      [-31.07, 817.46],
      [31.07, 1168.93],
      [31.07, 879.59],
    ],
  },
  {
    name: 'a box bay',
    bay: sampleBoxBay({ side: 'negative' }),
    outer: [
      [75, 525],
      [-75, 1875],
      [-75, 375],
    ],
    inner: [
      [-75, 375],
      [75, 1725],
      [75, 525],
    ],
  },
  {
    name: 'a canted bay with one depth whose sides cross before the front',
    // Each side takes 600 of the width of 1000, so the front runs 200 back over them.
    bay: southBay({ width: 1000 }),
    outer: [
      [31.07, 879.59],
      [-31.07, 231.07],
      [-31.07, 817.46],
    ],
    inner: [
      [-31.07, 817.46],
      [31.07, 168.93],
      [31.07, 879.59],
    ],
  },
]

function spansOf(bay: Bay, face: 'outer' | 'inner'): Span[] {
  return facetFaceSpans(bay, HOUSE_WALL_THICKNESS_MM, face).map(({ start, end }) => [start, end])
}

function expectSpans(actual: Span[], expected: Span[]): void {
  expect(actual).toHaveLength(expected.length)
  expected.forEach(([start, end], facet) => {
    expect(actual[facet]?.[0]).toBeCloseTo(start, FRACTION_DIGITS)
    expect(actual[facet]?.[1]).toBeCloseTo(end, FRACTION_DIGITS)
  })
}

describe('the span of each facet of a bay along its outer and inner face', () => {
  describe.each(CASES)('for $name', ({ bay, outer, inner }) => {
    it('starts and ends each facet where its outer face meets its neighbors', () => {
      expectSpans(spansOf(bay, 'outer'), outer)
    })

    it('starts and ends each facet where its inner face meets its neighbors', () => {
      expectSpans(spansOf(bay, 'inner'), inner)
    })
  })

  it('offsets a canted side and a box side by the amounts of the face measures', () => {
    expect(spansOf(southBay(), 'outer')[0]?.[0]).toBeCloseTo(CANTED_OFFSET_MM, FRACTION_DIGITS)
    expect(spansOf(sampleBoxBay({ side: 'negative' }), 'outer')[0]?.[0]).toBeCloseTo(
      BOX_OFFSET_MM,
      FRACTION_DIGITS,
    )
  })
})
