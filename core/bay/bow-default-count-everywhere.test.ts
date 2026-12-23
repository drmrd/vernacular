import { describe, expect, it } from 'vitest'
import { expandBays } from './bay-expansion'
import { bayFaceMeasures, facetFaceSpans } from './bay-face-measures'
import { facetLengths } from './bay-facets'
import { HOUSE_WALL_THICKNESS_MM, houseFloor } from './bay-house-test-support'
import { sampleBowBay } from './bay-test-support'
import { bowArc, bowCorners } from './bow-arc'

const DEFAULT_BOW_FACETS = 5
const FACES = ['outer', 'inner'] as const

function bowWithoutStoredCount() {
  const { segments, ...bow } = sampleBowBay({ side: 'negative' })
  void segments
  return bow
}

function expectEveryNumberFinite(value: unknown): void {
  expect(JSON.stringify(value)).not.toMatch(/null|NaN|Infinity/)
}

describe('a bow with no stored facet count', () => {
  it('gives the default count of its type to every reader of the count, with finite numbers', () => {
    const bow = bowWithoutStoredCount()
    const stored = sampleBowBay({ side: 'negative', segments: DEFAULT_BOW_FACETS })

    expect(facetFaceSpans(bow, HOUSE_WALL_THICKNESS_MM, 'outer')).toHaveLength(
      facetLengths(bow).length,
    )
    expect(bowArc(bow)).toEqual(bowArc(stored))
    expectEveryNumberFinite(bowArc(bow))
    expect(bowCorners(bow)).toEqual(bowCorners(stored))
    FACES.forEach((face) => {
      const measures = bayFaceMeasures(bow, HOUSE_WALL_THICKNESS_MM, face)
      expectEveryNumberFinite(measures)
      expect(measures).toEqual(bayFaceMeasures(stored, HOUSE_WALL_THICKNESS_MM, face))
      expect(facetFaceSpans(bow, HOUSE_WALL_THICKNESS_MM, face)).toEqual(
        facetFaceSpans(stored, HOUSE_WALL_THICKNESS_MM, face),
      )
    })
    const windows = expandBays(houseFloor([bow])).windows
    expect(windows).toHaveLength(DEFAULT_BOW_FACETS)
    expectEveryNumberFinite(windows)
    expect(windows).toEqual(expandBays(houseFloor([stored])).windows)
  })
})
