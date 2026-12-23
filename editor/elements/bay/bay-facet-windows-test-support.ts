import type { Bay, BayFacet } from '../../../core'
import { SAMPLE_WINDOW } from '../../../core/bay/bay-test-support'
import { southBay } from '../../../core/bay/bay-house-test-support'

/** The window of the front of the sample bay: 600 mm wide, centered, on a front 900 mm long. */
export const FRONT_WINDOW = { ...SAMPLE_WINDOW, width: 600 }

/**
 * The sample bay with a window in each facet, from the start of its wall: one with no width of
 * its own, the front at 600 mm wide, and a blank facet at the end. The sides are the right and the
 * left side of a bay on the negative side of its wall.
 */
export function bayWithWindowsOfEachKind(overrides: Partial<Bay> = {}): Bay {
  return southBay({
    facets: [{ window: { ...SAMPLE_WINDOW } }, { window: { ...FRONT_WINDOW } }, {}],
    ...overrides,
  })
}

/** The facets of that bay with the window of the front changed, or removed. */
export function facetsWithFront(front: BayFacet): BayFacet[] {
  return [{ window: { ...SAMPLE_WINDOW } }, front, {}]
}
