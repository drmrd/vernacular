import type { Bay, BayFacet, BayFacetWindow } from '../model/bay'
import { facetLengths } from './bay-facets'

/** The window that one facet of a bay takes. */
export interface FacetWindowChange {
  /** 0 is the facet nearest the start of the host wall. */
  facet: number
  /** Absent clears the facet. */
  window?: BayFacetWindow
}

function facetWithWindow(facet: BayFacet, window: BayFacetWindow | undefined): BayFacet {
  const blank = { ...facet }
  delete blank.window
  return window === undefined ? blank : { ...blank, window }
}

/** The bay with the windows of the named facets set or cleared, and an entry for every facet. */
export function withFacetWindows(bay: Bay, changes: readonly FacetWindowChange[]): Bay {
  const stored = bay.facets ?? []
  const length = Math.max(facetLengths(bay).length, stored.length)
  const facets = Array.from({ length }, (_, index) => {
    const facet = stored[index] ?? {}
    const change = changes.find((candidate) => candidate.facet === index)
    return change === undefined ? facet : facetWithWindow(facet, change.window)
  })
  return { ...bay, facets }
}
