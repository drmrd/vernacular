import { describe, expect, it } from 'vitest'
import type { Bay } from '../model/bay'
import { expandBays } from './bay-expansion'
import { houseFloor } from './bay-house-test-support'
import { facetLengths } from './bay-facets'
import { BOW_GLAZING, BOW_WINDOW, sampleBowBay } from './bay-test-support'

const DOUBLE_HUNG = { ...BOW_WINDOW, type: 'double-hung-window' }
const SINGLE_HUNG = { ...BOW_WINDOW, type: 'single-hung-window' }
const CASEMENT = { ...BOW_WINDOW }
const BOX_POST_MM = 100
const SOLID_POST_MM = 50
const HALF_BOX_MM = BOX_POST_MM / 2
const HALF_SOLID_MM = SOLID_POST_MM / 2
const POSITION_DIGITS = 2
const SMALL_BOW = { width: 1500, depth: 300 }

type Jambs = readonly [start: number, end: number]

function bowOf(types: readonly (typeof CASEMENT)[], overrides: Partial<Bay> = {}): Bay {
  return sampleBowBay({
    side: 'negative',
    segments: types.length,
    facets: types.map((window) => ({ window: { ...window } })),
    ...overrides,
  })
}

/**
 * Passes when each window fills its facet less the jambs at its two ends, which are measured from
 * the end of the facet nearest the start of the host wall, and stands between them.
 */
function expectJambs(bay: Bay, jambs: readonly Jambs[]): void {
  const lengths = facetLengths(bay)
  const windows = expandBays(houseFloor([bay])).windows

  expect(windows).toHaveLength(jambs.length)
  jambs.forEach(([start, end], index) => {
    const width = lengths[index]! - start - end
    expect(windows[index]?.width).toBeCloseTo(width, POSITION_DIGITS)
    expect(windows[index]?.position).toBeCloseTo(start + width / 2, POSITION_DIGITS)
  })
}

const casementPosts: readonly Jambs[] = [
  [SOLID_POST_MM, HALF_SOLID_MM],
  [HALF_SOLID_MM, HALF_SOLID_MM],
  [HALF_SOLID_MM, HALF_SOLID_MM],
  [HALF_SOLID_MM, HALF_SOLID_MM],
  [HALF_SOLID_MM, SOLID_POST_MM],
]
const hungPosts = (count: number): readonly Jambs[] => [
  [BOX_POST_MM, HALF_BOX_MM],
  ...Array.from({ length: count - 2 }, (): Jambs => [HALF_BOX_MM, HALF_BOX_MM]),
  [HALF_BOX_MM, BOX_POST_MM],
]
const allSolidPosts = (count: number): readonly Jambs[] => [
  [SOLID_POST_MM, HALF_SOLID_MM],
  ...Array.from({ length: count - 2 }, (): Jambs => [HALF_SOLID_MM, HALF_SOLID_MM]),
  [HALF_SOLID_MM, SOLID_POST_MM],
]

describe('the jamb of a bow window', () => {
  it('is a solid post of 50 mm between casement facets, half at each facet end, and a whole 50 mm at the wall', () => {
    expectJambs(bowOf(Array(5).fill(CASEMENT)), casementPosts)
  })

  it('ignores the jamb of the default window of the bow', () => {
    const bow = bowOf(Array(5).fill(CASEMENT), { glazing: { ...BOW_GLAZING, jamb: 200 } })

    expectJambs(bow, casementPosts)
  })

  it('is a box post of 100 mm between double-hung facets, half at each facet end, and a whole 100 mm at the wall', () => {
    expectJambs(bowOf(Array(5).fill(DOUBLE_HUNG)), hungPosts(5))
  })

  it('treats a single-hung facet as a double-hung one', () => {
    expectJambs(bowOf(Array(5).fill(SINGLE_HUNG)), hungPosts(5))
  })

  it('is a box post of 100 mm beside a double-hung facet and a solid post of 50 mm at the other posts', () => {
    const bow = bowOf([CASEMENT, DOUBLE_HUNG, CASEMENT, CASEMENT, CASEMENT])

    expectJambs(bow, [
      [SOLID_POST_MM, HALF_BOX_MM],
      [HALF_BOX_MM, HALF_BOX_MM],
      [HALF_BOX_MM, HALF_SOLID_MM],
      [HALF_SOLID_MM, HALF_SOLID_MM],
      [HALF_SOLID_MM, SOLID_POST_MM],
    ])
  })

  it('keeps the box posts of nine double-hung facets on the sample bow', () => {
    const bow = bowOf(Array(9).fill(DOUBLE_HUNG))

    expect(facetLengths(bow)[1]! - BOX_POST_MM).toBeGreaterThanOrEqual(BOX_POST_MM)
    expectJambs(bow, hungPosts(9))
  })

  it('drops every post to 50 mm when a box post would leave a facet under 100 mm of clear span', () => {
    const bow = bowOf(Array(9).fill(DOUBLE_HUNG), SMALL_BOW)

    expect(facetLengths(bow)[1]! - BOX_POST_MM).toBeLessThan(BOX_POST_MM)
    expectJambs(bow, allSolidPosts(9))
  })

  it('drops both halves of a post when only the facet beside it is cramped', () => {
    const bow = bowOf(
      [CASEMENT, DOUBLE_HUNG, ...Array<typeof CASEMENT>(7).fill(CASEMENT)],
      SMALL_BOW,
    )

    expectJambs(bow, allSolidPosts(9))
  })
})
