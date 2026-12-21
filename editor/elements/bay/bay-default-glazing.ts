import { bayTypeNamed, type Bay, type BayFacetWindow, type BayGlazing } from '../../../core'

/** The default window of a bay, or of its type for a bay that stores none. */
export function defaultGlazing(bay: Bay): BayGlazing {
  return bay.glazing ?? bayTypeNamed(bay.type).defaults.glazing
}

/** The window that a facet takes from the default window of its bay. */
export function defaultFacetWindow(bay: Bay): BayFacetWindow {
  const { type, height, sillHeight } = defaultGlazing(bay)
  return { type, height, sillHeight }
}
