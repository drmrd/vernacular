import type { Roof, RoofEdge } from '../model/roof'

/** The edge with no gutter: it has no `gutter` key, as in a saved file. */
export function withoutGutter(edge: RoofEdge): RoofEdge {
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
