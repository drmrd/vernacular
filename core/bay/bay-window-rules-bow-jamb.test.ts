import { describe, expect, it } from 'vitest'
import type { Bay } from '../model/bay'
import { expandBays } from './bay-expansion'
import { facetLengths } from './bay-facets'
import { HOUSE_WALL_THICKNESS_MM, houseFloor } from './bay-house-test-support'
import { miterFloors } from './bay-miter-test-support'
import {
  BOW_GLAZING,
  BOW_WINDOW,
  SAMPLE_GLAZING,
  sampleBay,
  sampleBowBay,
} from './bay-test-support'

const DOUBLE_HUNG = { ...BOW_WINDOW, type: 'double-hung-window' }
const SINGLE_HUNG = { ...BOW_WINDOW, type: 'single-hung-window' }
const CASEMENT = { ...BOW_WINDOW }
const BOX_POST_MM = 100
const SOLID_POST_MM = 50
const HALF_BOX_MM = BOX_POST_MM / 2
const HALF_SOLID_MM = SOLID_POST_MM / 2
const POSITION_DIGITS = 2
const SMALL_BOW = { width: 1500, depth: 300 }
const LEAST_CLEAR_SPAN_MM = 100
const END_FACETS_CRAMPED_BOW = { width: 1800, depth: 337.5 }
/** Seven facets, the second of exactly 200 mm: a double-hung sash there leaves 100 mm of clear span. */
const SECOND_FACET_200_MM_BOW = { width: 1000, depth: 414.7295026820447 }
/**
 * The same seven facets 2.5 percent wider: the first, 205 mm, keeps 105 mm of glass between post
 * jambs and 91.9 mm between the jambs that its miter asks for at the host wall.
 */
const FIRST_FACET_CRAMPED_BY_ITS_MITER_BOW = { width: 1025, depth: 425.0977402490958 }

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

  it('drops the posts beside the end facets alone when only those are under 100 mm of clear span', () => {
    const bow = bowOf(Array(9).fill(DOUBLE_HUNG), END_FACETS_CRAMPED_BOW)
    const length = facetLengths(bow)[1]!

    expect(length - HALF_BOX_MM - HALF_BOX_MM).toBeGreaterThanOrEqual(LEAST_CLEAR_SPAN_MM)
    expect(length - BOX_POST_MM - HALF_BOX_MM).toBeLessThan(LEAST_CLEAR_SPAN_MM)
    expectJambs(bow, [
      [SOLID_POST_MM, HALF_SOLID_MM],
      [HALF_SOLID_MM, HALF_BOX_MM],
      ...Array.from({ length: 5 }, (): Jambs => [HALF_BOX_MM, HALF_BOX_MM]),
      [HALF_BOX_MM, HALF_SOLID_MM],
      [HALF_SOLID_MM, SOLID_POST_MM],
    ])
  })

  it('keeps a box post beside a facet that has exactly 100 mm of clear span', () => {
    const bow = bowOf(
      [CASEMENT, DOUBLE_HUNG, ...Array<typeof CASEMENT>(5).fill(CASEMENT)],
      SECOND_FACET_200_MM_BOW,
    )
    const length = facetLengths(bow)[1]!
    const window = expandBays(houseFloor([bow])).windows[1]
    const startMiterFloor = miterFloors(bow, HOUSE_WALL_THICKNESS_MM)[1]!

    expect(length - HALF_BOX_MM - HALF_BOX_MM).toBe(LEAST_CLEAR_SPAN_MM)
    expect(startMiterFloor).toBeGreaterThan(HALF_SOLID_MM)
    expect(window?.width).toBeCloseTo(length - startMiterFloor - HALF_BOX_MM, POSITION_DIGITS)
  })

  it('drops the post beside a facet that its miter alone leaves under 100 mm of clear span', () => {
    const bow = bowOf(
      [CASEMENT, DOUBLE_HUNG, ...Array<typeof CASEMENT>(5).fill(CASEMENT)],
      FIRST_FACET_CRAMPED_BY_ITS_MITER_BOW,
    )
    const [wallEnd, between] = miterFloors(bow, HOUSE_WALL_THICKNESS_MM)
    const lengths = facetLengths(bow)
    const windows = expandBays(houseFloor([bow])).windows

    expect(lengths[0]! - SOLID_POST_MM - HALF_BOX_MM).toBeGreaterThanOrEqual(LEAST_CLEAR_SPAN_MM)
    expect(lengths[0]! - wallEnd! - HALF_BOX_MM).toBeLessThan(LEAST_CLEAR_SPAN_MM)
    expect(between).toBeGreaterThan(HALF_SOLID_MM)
    expect(windows[1]!.position - windows[1]!.width / 2).toBeCloseTo(between!, POSITION_DIGITS)
  })

  it('keeps a window past the miter at each end on the host wall, where that exceeds the solid post', () => {
    const bow = bowOf(
      [CASEMENT, DOUBLE_HUNG, ...Array<typeof CASEMENT>(5).fill(CASEMENT)],
      SECOND_FACET_200_MM_BOW,
    )
    const floors = miterFloors(bow, HOUSE_WALL_THICKNESS_MM)
    const wallEndFloor = floors[0]!
    const lengths = facetLengths(bow)
    const windows = expandBays(houseFloor([bow])).windows
    const first = windows[0]!
    const last = windows[windows.length - 1]!

    expect(wallEndFloor).toBeGreaterThan(SOLID_POST_MM)
    expect(first.position - first.width / 2).toBeCloseTo(wallEndFloor, POSITION_DIGITS)
    expect(lengths.at(-1)! - last.position - last.width / 2).toBeCloseTo(
      wallEndFloor,
      POSITION_DIGITS,
    )
  })

  it('draws no window on a facet with none and gives its posts the solid width', () => {
    const casements = Array.from({ length: 4 }, () => ({ window: { ...CASEMENT } }))
    const bow = sampleBowBay({ side: 'negative', facets: [...casements, {}] })

    expectJambs(bow, casementPosts.slice(0, 4))
  })

  it('moves a window along its facet by its offset from the middle of the clear span', () => {
    const bow = bowOf(Array(5).fill(CASEMENT))
    bow.facets![1] = { window: { ...CASEMENT, width: 200, offset: 40 } }
    const window = expandBays(houseFloor([bow])).windows[1]
    const length = facetLengths(bow)[1]!

    expect(window?.position).toBeCloseTo(length / 2 + 40, POSITION_DIGITS)
  })

  it('keeps the jamb of the glazing at both ends of a facet of a bay that is not a bow', () => {
    const jamb = 120
    const bay = sampleBay({ glazing: { ...SAMPLE_GLAZING, jamb } })
    const windows = expandBays(houseFloor([bay])).windows

    facetLengths(bay).forEach((length, index) => {
      expect(windows[index]?.width).toBeCloseTo(length - 2 * jamb, POSITION_DIGITS)
    })
  })
})
