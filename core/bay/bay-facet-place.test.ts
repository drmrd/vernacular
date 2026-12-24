import { describe, expect, it } from 'vitest'
import { facetsAtThePlaceOf, type FacetCounts } from './bay-facet-place'

/** The old facets at the place of every facet of the new shape, in the order of the new facets. */
function placesOfEveryNewFacet(counts: FacetCounts): number[][] {
  return Array.from({ length: counts.now }, (_, facet) => facetsAtThePlaceOf(facet, counts))
}

const CHANGES_TO_THREE_FACETS = [
  { was: 3, now: 3, places: [[0], [1], [2]] },
  { was: 4, now: 3, places: [[0], [1, 2], [3]] },
  { was: 5, now: 3, places: [[0], [2], [4]] },
  { was: 6, now: 3, places: [[0], [2, 3], [5]] },
  { was: 7, now: 3, places: [[0], [3], [6]] },
  { was: 8, now: 3, places: [[0], [3, 4], [7]] },
  { was: 9, now: 3, places: [[0], [4], [8]] },
]

const CHANGES_TO_FIVE_FACETS = [
  { was: 3, now: 5, places: [[0], [1], [1], [1], [2]] },
  { was: 4, now: 5, places: [[0], [1], [1, 2], [2], [3]] },
  { was: 5, now: 5, places: [[0], [1], [2], [3], [4]] },
  { was: 6, now: 5, places: [[0], [1], [2, 3], [4], [5]] },
  { was: 7, now: 5, places: [[0], [1], [3], [5], [6]] },
  { was: 8, now: 5, places: [[0], [1, 2], [3, 4], [5, 6], [7]] },
  { was: 9, now: 5, places: [[0], [2], [4], [6], [8]] },
]

describe('the old facets at the place of a new facet of a bay', () => {
  it.each([...CHANGES_TO_THREE_FACETS, ...CHANGES_TO_FIVE_FACETS])(
    'keeps the ends at the ends and spreads the front over the front, $was facets to $now',
    ({ was, now, places }) => {
      expect(placesOfEveryNewFacet({ was, now })).toEqual(places)
    },
  )

  it.each([3, 4, 5, 6, 7, 8, 9])('is the facet itself when a bay keeps %i facets', (count) => {
    const eachItself = Array.from({ length: count }, (_, facet) => [facet])

    expect(placesOfEveryNewFacet({ was: count, now: count })).toEqual(eachItself)
  })
})
