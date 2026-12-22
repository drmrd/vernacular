import { describe, expect, it } from 'vitest'
import { LENGTH_TOLERANCE_MM } from '../geometry/tolerance'
import { expandBays } from './bay-expansion'
import { facetLengths } from './bay-facets'
import { HOUSE_WALL_THICKNESS_MM, houseFloor } from './bay-house-test-support'
import { FACE_PAST_MITER_MM, cornerSetbacks } from './bay-miter-test-support'
import { sampleBowBay } from './bay-test-support'

const FACETS = 3
/** Deeper than 0.26 of its width, where a post of 25 mm no longer clears the miter on a 150 mm wall. */
const DEEP_BOW = { width: 2400, depth: 720 }
describe('the jamb of a bow window at a mitered corner', () => {
  it('keeps the void of each window of a deep three-facet bow 12.5 mm past the miter', () => {
    const bow = sampleBowBay({ side: 'negative', segments: FACETS, ...DEEP_BOW })
    const setbacks = cornerSetbacks(bow, HOUSE_WALL_THICKNESS_MM)
    const lengths = facetLengths(bow)
    const windows = expandBays(houseFloor([bow])).windows

    expect(windows).toHaveLength(FACETS)
    windows.forEach((window, index) => {
      const start = window.position - window.width / 2
      const end = lengths[index]! - window.position - window.width / 2
      const leastStart = setbacks[index]! + FACE_PAST_MITER_MM - LENGTH_TOLERANCE_MM
      const leastEnd = setbacks[index + 1]! + FACE_PAST_MITER_MM - LENGTH_TOLERANCE_MM

      expect(start, `facet ${index} at its start`).toBeGreaterThanOrEqual(leastStart)
      expect(end, `facet ${index} at its end`).toBeGreaterThanOrEqual(leastEnd)
    })
  })
})
