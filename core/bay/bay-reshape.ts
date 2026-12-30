import type { Bay } from '../model/bay'
import type { Floor } from '../model/types'
import type { FacetCounts } from './bay-facet-place'
import { facetLengths } from './bay-facets'

/** A bay as it was and as it becomes. */
export interface BayReshape {
  readonly before: Bay
  readonly after: Bay
}

export function facetCounts(before: Bay, after: Bay): FacetCounts {
  return { was: facetLengths(before).length, now: facetLengths(after).length }
}

export function facetNumbers(count: number): number[] {
  return Array.from({ length: count }, (_, facet) => facet)
}

/**
 * Whether two bays have the id, as a damaged file can hold. Their facets then share names, so what
 * is kept by a facet name, paint or a finish area, stays where it is.
 */
export function isIdOfTwoBays(floors: readonly Floor[], bayId: string): boolean {
  const bays = floors.flatMap((floor) => floor.bays ?? [])
  return bays.filter((bay) => bay.id === bayId).length > 1
}
