import { outlineEdgeFacing, porchRoofSides, type Porch } from '../../../core'
import { namesBySide } from '../compass-side-names'

// The edges of one side lie on one line, so the first edge gives its direction.
function roofSideNames(
  porch: Porch,
  part: string,
  northBearing: number | undefined,
): ReadonlyMap<string, string> {
  const sides = porchRoofSides(porch).flatMap(({ edgeIds: [id = ''] }) => {
    const side = outlineEdgeFacing(porch.outline, id, northBearing)
    return side === undefined ? [] : [{ id, side }]
  })
  return namesBySide(sides, part)
}

/**
 * The name of each roof side, by the id of its first edge: "South edge", or "South edge 2" where two
 * sides face one way.
 */
export function porchRoofSideNames(
  porch: Porch,
  northBearing?: number,
): ReadonlyMap<string, string> {
  return roofSideNames(porch, 'edge', northBearing)
}

/**
 * The name of each roof plane, by its edge id: "South plane", or "South plane 2" where two sides
 * face one way. A gable side counts too, so a plane has the number of its edge.
 */
export function porchRoofPlaneNames(
  porch: Porch,
  northBearing?: number,
): ReadonlyMap<string, string> {
  return roofSideNames(porch, 'plane', northBearing)
}
