import type { Porch, PorchEdge } from '../model/porch'
import type { Roof, RoofEdge, RoofEdgeKind } from '../model/roof'

function defaultRoofEdgeKind(edge: PorchEdge): RoofEdgeKind {
  return edge.kind === 'attached' ? 'abutting' : 'eave'
}

function porchRoofEdge(edge: PorchEdge): RoofEdge {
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
  if (porch.roof.plateHeight !== undefined) roof.plateHeight = porch.roof.plateHeight
  return roof
}
