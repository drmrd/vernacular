import { afterEach, describe, expect, it } from 'vitest'
import { cleanup, screen } from '@testing-library/react'
import { facetFaceSpans, facetLengths } from '../../../core'
import { HOUSE_WALL_THICKNESS_MM } from '../../../core/bay/bay-house-test-support'
import { miterFloors } from '../../../core/bay/bay-miter-test-support'
import { BOW_WINDOW, sampleBowBay } from '../../../core/bay/bay-test-support'
import {
  enter,
  renderBayInspector,
  resetBayMeasureFace,
  storedBay,
} from './bay-inspector-test-support'

afterEach(() => {
  cleanup()
  resetBayMeasureFace()
})

const SOLID_WALL_JAMB_MM = 50
const WINDOW_WIDTH_MM = 200
const MM_PER_M = 1000

// A three facet casement bow 2400 mm wide and 720 mm deep on the 150 mm house wall. Its first facet
// keeps the 50 mm solid jamb at the host wall, whose miter floor is lower, and the miter floor of
// its inner corner (about 40.8 mm) in place of the 25 mm half post.
const DEEP_BOW = sampleBowBay({
  width: 2400,
  depth: 720,
  segments: 3,
  facets: Array.from({ length: 3 }, () => ({
    window: { ...BOW_WINDOW, width: WINDOW_WIDTH_MM },
  })),
})

/** Millimeters from the left end of the outer face of the first facet to its centered window. */
function centeredPositionOnFirstFacet(): number {
  const [, innerFloor] = miterFloors(DEEP_BOW, HOUSE_WALL_THICKNESS_MM)
  const length = facetLengths(DEEP_BOW)[0]!
  const clearMiddle = SOLID_WALL_JAMB_MM + (length - SOLID_WALL_JAMB_MM - innerFloor!) / 2
  const faceStart = facetFaceSpans(DEEP_BOW, HOUSE_WALL_THICKNESS_MM, 'outer')[0]!.start
  return clearMiddle - faceStart - WINDOW_WIDTH_MM / 2
}

describe('the window position of the first facet of a deep bow', () => {
  it('reads a centered window from the middle of the clear span past the miter floor', () => {
    renderBayInspector(DEEP_BOW)

    const meters = (centeredPositionOnFirstFacet() / MM_PER_M).toFixed(3)
    expect(screen.getByLabelText('Window position')).toHaveValue(meters)
  })

  it('stores no offset for a position typed at the middle of the clear span past the miter floor', async () => {
    const { session } = renderBayInspector(DEEP_BOW)

    await enter('Window position', `${centeredPositionOnFirstFacet().toFixed(3)} mm`)

    expect(storedBay(session)?.facets?.[0]?.window?.offset).toBeCloseTo(0, 1)
  })
})
