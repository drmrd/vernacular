import { outlineEdgeFacing, porchRoofEdge, porchRoofSides, type Porch } from '../../../core'
import { namesBySide, type PartOnSide } from '../compass-side-names'

function edgesOnSides(
  porch: Porch,
  edgeIds: readonly string[],
  northBearing: number | undefined,
): PartOnSide[] {
  return edgeIds.flatMap((id) => {
    const side = outlineEdgeFacing(porch.outline, id, northBearing)
    return side === undefined ? [] : [{ id, side }]
  })
}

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

function openSideIds(porch: Porch): string[] {
  return porchRoofSides(porch).map(({ edgeIds: [id = ''] }) => id)
}

function attachedEaveIds(porch: Porch): string[] {
  return porch.outline
    .filter((edge) => edge.kind === 'attached' && porchRoofEdge(edge).kind === 'eave')
    .map(({ id }) => id)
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
 * face one way. A gable side counts too, so a plane has the number of its edge. An attached edge can
 * have an eave in a stored plan, and its plane takes a number after the open sides.
 */
export function porchRoofPlaneNames(
  porch: Porch,
  northBearing?: number,
): ReadonlyMap<string, string> {
  const edgeIds = [...openSideIds(porch), ...attachedEaveIds(porch)]
  return namesBySide(edgesOnSides(porch, edgeIds, northBearing), 'plane')
}
