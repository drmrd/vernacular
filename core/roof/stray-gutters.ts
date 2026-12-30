import type { Roof, RoofEdge, RoofGutter } from '../model/roof'

/** The edge with no gutter: it has no `gutter` key, as in a saved file. */
export function withoutGutter<Edge extends { gutter?: RoofGutter }>(edge: Edge): Edge {
  const bare = { ...edge }
  delete bare.gutter
  return bare
}

function hasStrayGutter({ kind, gutter }: RoofEdge): boolean {
  return gutter !== undefined && kind !== 'eave'
}

/**
 * The roof with a gutter on eaves only, or the very roof when it stores no other one. A build that
 * does not know gutters keeps the gutter of an eave that it makes a gable, so a saved file can hold
 * one there (ADR-0291).
 */
export function withoutStrayGutters(roof: Roof): Roof {
  if (!roof.outline.some(hasStrayGutter)) return roof
  const outline = roof.outline.map((edge) => (hasStrayGutter(edge) ? withoutGutter(edge) : edge))
  return { ...roof, outline }
}

/**
 * The new outline with no gutter on an edge that is no eave and that already had such a gutter on
 * the stored roof. A caller that moves the corners of the stored outline sends that gutter back.
 */
export function withoutStrayGuttersOf(stored: Roof, outline: readonly RoofEdge[]): RoofEdge[] {
  const strayIds = new Set(stored.outline.filter(hasStrayGutter).map(({ id }) => id))
  return outline.map((edge) =>
    strayIds.has(edge.id) && hasStrayGutter(edge) ? withoutGutter(edge) : edge,
  )
}
