/** How many facets a bay has before and after a change of its shape. Each is 3 or more. */
export interface FacetCounts {
  readonly was: number
  readonly now: number
}

/** The old facets that a facet of the new shape takes, the preferred one first. */
export type FacetPlaces = (facet: number, counts: FacetCounts) => number[]

/** The old facet with the same number, or none for a facet that the bay gained. */
export function facetsWithTheNumberOf(facet: number, { was }: FacetCounts): number[] {
  return facet < was ? [facet] : []
}

/**
 * The old facets at the place of facet `facet` of the new shape, the preferred one first. The end
 * facets keep to the ends. A facet of the front takes the old front facet that its middle falls
 * in, or the two on each side when the middle falls between them (ADR-0306).
 */
export function facetsAtThePlaceOf(facet: number, { was, now }: FacetCounts): number[] {
  if (facet === 0) return [0]
  if (facet === now - 1) return [was - 1]
  // The middle lies `numerator / denominator` old front facets from the start of the front. The
  // whole numbers tell exactly whether it falls between two of them.
  const numerator = (2 * facet - 1) * (was - 2)
  const denominator = 2 * (now - 2)
  const passed = Math.floor(numerator / denominator)
  return numerator % denominator === 0 ? [passed, passed + 1] : [passed + 1]
}
