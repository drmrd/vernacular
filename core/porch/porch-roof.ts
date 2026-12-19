import type { Porch, PorchEdge } from '../model/porch'
import type { Roof, RoofEdge, RoofEdgeKind } from '../model/roof'

function defaultRoofEdgeKind(edge: PorchEdge): RoofEdgeKind {
  return edge.kind === 'attached' ? 'abutting' : 'eave'
}

/** The roof edge of a porch edge: its own kind, else abutting for an attached edge and eave for an open one. */
export function porchRoofEdge(edge: PorchEdge): RoofEdge {
  return { id: edge.id, start: edge.start, kind: edge.roofEdge ?? defaultRoofEdgeKind(edge) }
}

/** The roof body of a porch, or undefined for a porch with no roof (ADR-0259). */
export function porchRoof(porch: Porch): Roof | undefined {
  if (porch.roof === undefined) return undefined
  const roof: Roof = {
    id: porch.id,
    outline: porch.outline.map(porchRoofEdge),
    pitch: porch.roof.pitch,
    overhang: porch.roof.overhang,
    rakeOverhang: porch.roof.overhang,
  }
  if (porch.plateHeight !== undefined) roof.plateHeight = porch.plateHeight
  return roof
}
