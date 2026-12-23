import type { Bay, BayFacet, BayFacetWindow } from '../model/bay'
import { defaultFacetWindow } from './bay-default-glazing'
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

/** A facet with the default window of its bay. */
function facetWithDefaultWindow(bay: Bay): BayFacet {
  return { window: defaultFacetWindow(bay) }
}

/** The bay with the default window in every facet of its form. */
export function withDefaultFacetWindows(bay: Bay): Bay {
  return { ...bay, facets: facetLengths(bay).map(() => facetWithDefaultWindow(bay)) }
}

/**
 * The changed bay with one facet entry for each of its facets after its facet count changed. The
 * facets that remain keep their entries by number, and added facets take the default window. A bay
 * that stored no entries stores none while its count stays or falls.
 */
export function withFacetsForCount(before: Bay, after: Bay): Bay {
  const [was, now] = [facetLengths(before).length, facetLengths(after).length]
  if (now === was || (now < was && after.facets === undefined)) return after
  const stored = after.facets ?? []
  const facets = Array.from({ length: now }, (_, index) =>
    index < was ? (stored[index] ?? {}) : facetWithDefaultWindow(after),
  )
  return { ...after, facets }
}
