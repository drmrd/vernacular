import { describe, expect, it } from 'vitest'
import {
  MAX_BOW_SEGMENTS,
  exteriorRegionRef,
  facetWallId,
  storyExteriorRef,
  surfaceKey,
  type SurfaceEntryChange,
  type SurfaceRef,
  type SurfaceTreatment,
} from '../../../core'
import { HOUSE_FLOOR_ID, southBay } from '../../../core/bay/bay-house-test-support'
import { sampleBowBay } from '../../../core/bay/bay-test-support'
import {
  DISTINCT_COLORS,
  claddingOf,
  paintOf,
} from '../../paint/cladding-values-fixtures-test-support'
import { matchingFacetEntries, type ShownFacet } from './bay-facet-finish'

/** The indexes of the three facets of the south bay. */
const RIGHT = 0
const FRONT = 1
const LEFT = 2

const SHINGLES = claddingOf('shingle-siding', 180)
const STUCCO = claddingOf('stucco')

const region = (index: number, side: 'left' | 'right' = 'right', bayId = 'bay-1') =>
  exteriorRegionRef(facetWallId(bayId, index), side)

function shownAt(index: number, side: 'left' | 'right' = 'right'): ShownFacet {
  const wallId = facetWallId('bay-1', index)
  return { facet: { index, name: 'Front', wallId, sides: [side] }, side }
}

/** A copy with the keys of every record reversed, as a hand edit of a project file can leave them. */
function withKeysReversed<T>(value: T): T {
  if (Array.isArray(value)) return value.map(withKeysReversed) as T
  if (typeof value !== 'object' || value === null) return value
  const entries = Object.entries(value).reverse()
  return Object.fromEntries(entries.map(([key, held]) => [key, withKeysReversed(held)])) as T
}

const inKeyOrder = (changes: readonly SurfaceEntryChange[]) =>
  [...changes].sort((one, other) =>
    surfaceKey(one.surface).localeCompare(surfaceKey(other.surface)),
  )

/** What matching the front of the south bay changes, with these entries stored. */
const matchFront = (...entries: [SurfaceRef, SurfaceTreatment][]) =>
  inKeyOrder(matchingFacetEntries(shownAt(FRONT), southBay(), paintOf(...entries)))

const bothOthers = (treatment: SurfaceTreatment, side: 'left' | 'right' = 'right') => [
  { surface: region(RIGHT, side), treatment },
  { surface: region(LEFT, side), treatment },
]

describe('matching the facets of a bay to a shown facet with its own cladding', () => {
  it('gives each of the other facets a copy of it', () => {
    expect(matchFront([region(FRONT), SHINGLES])).toEqual(bothOthers(SHINGLES))
  })

  it.each([
    { what: 'another cladding', other: STUCCO },
    { what: 'the same cladding in another size', other: claddingOf('shingle-siding', 240) },
    {
      what: 'the same cladding in another color',
      other: claddingOf('shingle-siding', 180, [DISTINCT_COLORS[0]!.color]),
    },
  ])('replaces $what on another facet', ({ other }) => {
    expect(other).not.toEqual(SHINGLES)

    const changes = matchFront(
      [region(FRONT), SHINGLES],
      [region(RIGHT), other],
      [region(LEFT), structuredClone(SHINGLES)],
    )

    expect(changes).toEqual([{ surface: region(RIGHT), treatment: SHINGLES }])
  })
})

describe('matching the facets of a bay to a shown facet that shows its story', () => {
  it('removes the own cladding of the facet that has one, and no other entry', () => {
    const changes = matchFront(
      [storyExteriorRef(HOUSE_FLOOR_ID), claddingOf('clapboard')],
      [region(LEFT), STUCCO],
    )

    expect(changes).toEqual([{ surface: region(LEFT) }])
  })
})

describe('matching the facets of a bay whose facets agree already', () => {
  it('changes nothing when every facet has a cladding of the same value', () => {
    const changes = matchFront(
      [region(FRONT), SHINGLES],
      [region(RIGHT), structuredClone(SHINGLES)],
      [region(LEFT), structuredClone(SHINGLES)],
    )

    expect(changes).toEqual([])
  })

  it('changes nothing when a cladding of the same value has its keys in another order', () => {
    const reordered = withKeysReversed(SHINGLES)
    expect(reordered).toEqual(SHINGLES)
    expect(JSON.stringify(reordered)).not.toBe(JSON.stringify(SHINGLES))

    const changes = matchFront(
      [region(FRONT), SHINGLES],
      [region(RIGHT), reordered],
      [region(LEFT), withKeysReversed(SHINGLES)],
    )

    expect(changes).toEqual([])
  })

  it('changes nothing in a project with no paint', () => {
    expect(matchingFacetEntries(shownAt(FRONT), southBay(), undefined)).toEqual([])
  })
})

describe('the surfaces that matching the facets of a bay writes', () => {
  it('leaves the other side, the room side, the story, and another bay alone', () => {
    const roomSide: SurfaceRef = {
      kind: 'wall-face',
      wallId: facetWallId('bay-1', RIGHT),
      side: 'left',
    }

    const changes = matchFront(
      [region(FRONT), SHINGLES],
      [region(FRONT, 'left'), STUCCO],
      [region(LEFT, 'left'), STUCCO],
      [roomSide, STUCCO],
      [storyExteriorRef(HOUSE_FLOOR_ID), claddingOf('clapboard')],
      [region(RIGHT, 'right', 'bay-10'), STUCCO],
    )

    expect(changes).toEqual(bothOthers(SHINGLES))
  })

  it('are those of the side shown, on every facet', () => {
    const paint = paintOf([region(FRONT, 'left'), SHINGLES], [region(LEFT), STUCCO])

    const changes = matchingFacetEntries(shownAt(FRONT, 'left'), southBay(), paint)

    expect(inKeyOrder(changes)).toEqual(bothOthers(SHINGLES, 'left'))
  })

  it('are those of the eight other facets of the widest bow', () => {
    const bow = sampleBowBay({ side: 'negative', segments: MAX_BOW_SEGMENTS })
    const shown = 4

    const changes = matchingFacetEntries(shownAt(shown), bow, paintOf([region(shown), SHINGLES]))

    const others = Array.from({ length: MAX_BOW_SEGMENTS }, (_, index) => index).filter(
      (index) => index !== shown,
    )
    expect(inKeyOrder(changes)).toEqual(
      others.map((index) => ({ surface: region(index), treatment: SHINGLES })),
    )
  })
})
