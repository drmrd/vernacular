import { isStrictlyConvex, woundByArea } from '../geometry/convex-loop-rules'
import type { Porch, PorchEdge, PorchRoof } from '../model/porch'
import type { Roof, RoofEdge, RoofEdgeKind } from '../model/roof'

export function defaultRoofEdgeKind(edge: PorchEdge): RoofEdgeKind {
  return edge.kind === 'attached' ? 'abutting' : 'eave'
}

export function roofEdgeKindOf(edge: PorchEdge): RoofEdgeKind {
  return edge.roofEdge ?? defaultRoofEdgeKind(edge)
}

/**
 * Whether the edge can have a gutter. An attached edge cannot, even when it stores the kind `eave`:
 * its trough would run along the house wall.
 */
export function isOpenEave(edge: PorchEdge): boolean {
  return edge.kind === 'open' && roofEdgeKindOf(edge) === 'eave'
}

/**
 * The roof edge of a porch edge: its own kind, else abutting for an attached edge and eave for an
 * open one. An open eave carries its gutter.
 */
export function porchRoofEdge(edge: PorchEdge): RoofEdge {
  const roofEdge: RoofEdge = { id: edge.id, start: edge.start, kind: roofEdgeKindOf(edge) }
  if (edge.gutter !== undefined && isOpenEave(edge)) roofEdge.gutter = edge.gutter
  return roofEdge
}

/** A roof body with the values that every body of a porch shares, on the given outline. */
export function porchRoofOn(porch: Porch, values: PorchRoof, outline: RoofEdge[]): Roof {
  const roof: Roof = {
    id: porch.id,
    outline,
    pitch: values.pitch,
    overhang: values.overhang,
    rakeOverhang: values.overhang,
  }
  if (porch.plateHeight !== undefined) roof.plateHeight = porch.plateHeight
  if (values.profile !== undefined) roof.profile = values.profile
  return roof
}

/**
 * The one roof body of a porch, or undefined for a porch with no roof (ADR-0259) and for a porch
 * whose outline is not convex, which `porchRoofBodies` roofs (ADR-0281).
 */
export function porchRoof(porch: Porch): Roof | undefined {
  if (porch.roof === undefined || !isStrictlyConvex(woundByArea(porch.outline).edges)) {
    return undefined
  }
  return porchRoofOn(porch, porch.roof, porch.outline.map(porchRoofEdge))
}
