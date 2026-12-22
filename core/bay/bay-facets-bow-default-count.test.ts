import { describe, expect, it } from 'vitest'
import { bayFacets, facetLengths } from './bay-facets'
import { sampleBowBay } from './bay-test-support'

const HOST_WALL = { start: { x: 0, y: 0 }, end: { x: 8000, y: 0 } }
const DEFAULT_BOW_FACETS = 5

function bowWithoutStoredCount() {
  const { segments, ...bow } = sampleBowBay()
  void segments
  return bow
}

describe('a bow with no stored facet count', () => {
  it('is laid out with the default count of its type and not with a count of nothing', () => {
    const bow = bowWithoutStoredCount()
    const stored = sampleBowBay({ segments: DEFAULT_BOW_FACETS })

    expect(facetLengths(bow)).toHaveLength(DEFAULT_BOW_FACETS)
    expect(facetLengths(bow).every(Number.isFinite)).toBe(true)
    expect(facetLengths(bow)).toEqual(facetLengths(stored))
    expect(bayFacets(bow, HOST_WALL)).toEqual(bayFacets(stored, HOST_WALL))
  })
})
