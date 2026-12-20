import { describe, expect, it } from 'vitest'
import type { BayFacetWindow } from '../model/bay'
import { BAY_MESSAGES } from './bay-messages'
import { checkFacetWindow, windowWidthOnFacet } from './bay-window-rules'
import { SAMPLE_WINDOW } from './bay-test-support'

const FRONT_LENGTH = 1200
const JAMB = 150

function windowOf(fields: Partial<BayFacetWindow> = {}): BayFacetWindow {
  return { ...SAMPLE_WINDOW, ...fields }
}

function refusal(fields: Partial<BayFacetWindow>, facetLength = FRONT_LENGTH): string | undefined {
  return checkFacetWindow(windowOf(fields), facetLength, JAMB)
}

describe('the width of a window on a facet', () => {
  it('is the width that the setting names', () => {
    expect(windowWidthOnFacet(windowOf({ width: 600 }), FRONT_LENGTH, JAMB)).toBe(600)
  })

  it('fills the facet less the jamb at each end when the setting names none', () => {
    expect(windowWidthOnFacet(windowOf(), FRONT_LENGTH, JAMB)).toBe(900)
  })
})

describe('the fit of a window on a facet', () => {
  it('accepts a window with no width, which fills the facet', () => {
    expect(refusal({})).toBeUndefined()
  })

  it('accepts a window that leaves exactly the jamb at each end', () => {
    expect(refusal({ width: 900 })).toBeUndefined()
  })

  it('refuses a window that leaves less than the jamb at an end', () => {
    expect(refusal({ width: 901 })).toBe(BAY_MESSAGES.windowTooWideForTheFacet)
  })

  it('accepts the smallest opening width and refuses one narrower', () => {
    expect(refusal({ width: 50 })).toBeUndefined()
    expect(refusal({ width: 49 })).toBe(BAY_MESSAGES.windowTooNarrow)
  })

  it('accepts a window with no width on a facet too short for one, which then has no window', () => {
    expect(refusal({}, 350)).toBeUndefined()
    expect(refusal({}, 349)).toBeUndefined()
    expect(refusal({}, 200)).toBeUndefined()
  })

  it('refuses a window with a width of its own on a facet too short for it', () => {
    expect(refusal({ width: 50 }, 350)).toBeUndefined()
    expect(refusal({ width: 50 }, 349)).toBe(BAY_MESSAGES.windowTooWideForTheFacet)
  })
})

describe('the offset of a window on a facet', () => {
  it('accepts an offset that keeps the jamb at the nearer end, toward either end', () => {
    expect(refusal({ width: 600, offset: 150 })).toBeUndefined()
    expect(refusal({ width: 600, offset: -150 })).toBeUndefined()
  })

  it('refuses an offset that pushes the window into the jamb, toward either end', () => {
    expect(refusal({ width: 600, offset: 151 })).toBe(BAY_MESSAGES.windowOffTheFacet)
    expect(refusal({ width: 600, offset: -151 })).toBe(BAY_MESSAGES.windowOffTheFacet)
  })

  it('refuses any offset for a window that fills the facet', () => {
    expect(refusal({ offset: 10 })).toBe(BAY_MESSAGES.windowOffTheFacet)
  })
})
