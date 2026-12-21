import { outlineEdgeFacing, porchRoofSides, type Porch } from '../../../core'
import { namesBySide } from '../compass-side-names'

/**
 * The name of each roof side, by the id of its first edge: "South edge", or "South edge 2" where two
 * sides face one way. The edges of one side lie on one line, so the first edge gives its direction.
 */
export function porchRoofSideNames(
  porch: Porch,
  northBearing?: number,
): ReadonlyMap<string, string> {
  const sides = porchRoofSides(porch).flatMap(({ edgeIds: [id = ''] }) => {
    const side = outlineEdgeFacing(porch.outline, id, northBearing)
    return side === undefined ? [] : [{ id, side }]
  })
  return namesBySide(sides, 'edge')
}
