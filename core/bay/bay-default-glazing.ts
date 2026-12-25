import type { Bay, BayFacetWindow, BayGlazing } from '../model/bay'
import { builtinBayTypes } from '../registries/bay-types'
import { getEntry } from '../registries/registry'
import { bayTypeNamed } from './bay-type-named'

/**
 * The default window of a bay, or of its type for a bay that stores none. A type that the registry
 * does not hold gives that of a canted bay, which is how such a bay is laid out.
 */
export function defaultGlazing(bay: Bay): BayGlazing {
  const bayType = getEntry(builtinBayTypes, bay.type) ?? bayTypeNamed('canted-bay')
  return bay.glazing ?? bayType.defaults.glazing
}

/** The window that a facet takes from the default window of its bay. */
export function defaultFacetWindow(bay: Bay): BayFacetWindow {
  const { type, height, sillHeight } = defaultGlazing(bay)
  return { type, height, sillHeight }
}
