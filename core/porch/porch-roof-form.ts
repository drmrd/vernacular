import type { Porch, PorchEdge } from '../model/porch'
import type { RoofEdge, RoofEdgeKind } from '../model/roof'
import { edgeKindsForForm, roofFormOf, roofFormsFor, type RoofForm } from '../roof/roof-form'
import { defaultRoofEdgeKind, porchRoof, porchRoofEdge } from './porch-roof'
import type { PorchRoofSide } from './porch-roof-bodies'
import { woundStoredPorch } from './porch-winding'

/** The edges of a porch roof of one body, or undefined for a porch with no roof or several bodies. */
function edgesOfOneBody(porch: Porch): RoofEdge[] | undefined {
  return porchRoof(woundStoredPorch(porch))?.outline
}

/** An edge with the roof edge kind, which is stored only where it is not the default of the edge. */
function withRoofEdgeKind(edge: PorchEdge, kind: RoofEdgeKind): PorchEdge {
  const changed: PorchEdge = { ...edge, roofEdge: kind }
  if (kind === defaultRoofEdgeKind(edge)) delete changed.roofEdge
  return changed
}

/**
 * The forms a roof of this outline can take without a change to an edge against the house. A roof
 * of several bodies has one named form, with an eave along every open edge.
 */
export function porchRoofForms(porch: Porch): RoofForm[] {
  if (porch.roof === undefined) return []
  const edges = edgesOfOneBody(porch)
  return edges === undefined ? ['hip'] : roofFormsFor(edges)
}

/** The form that the roof edge kinds of the porch spell, or 'mixed' when they spell none. */
export function porchRoofFormOf(porch: Porch): RoofForm | 'mixed' {
  const edges = edgesOfOneBody(porch)
  if (edges !== undefined) return roofFormOf(edges)
  const openEdges = porch.outline.filter((edge) => edge.kind === 'open')
  return openEdges.every((edge) => porchRoofEdge(edge).kind === 'eave') ? 'hip' : 'mixed'
}

/**
 * The outline with the roof edge kinds that give the form. Only open edges change. A shed has one
 * slope, so a porch whose roof is not of one body, as with inside corners, has none: that throws.
 */
export function porchOutlineForForm(porch: Porch, form: RoofForm): PorchEdge[] {
  const edges = edgesOfOneBody(porch)
  if (edges === undefined && form === 'shed') {
    throw new Error(
      'A shed roof needs a porch roof of one body, which a porch with inside corners does not have',
    )
  }
  const kinds = edges === undefined ? {} : edgeKindsForForm(edges, form)
  return porch.outline.map((edge) =>
    edge.kind === 'open' ? withRoofEdgeKind(edge, kinds[edge.id] ?? 'eave') : edge,
  )
}

/** The outline with the roof edge kind on every edge of one roof side. */
export function porchOutlineWithSideKind(
  porch: Porch,
  side: PorchRoofSide,
  kind: RoofEdgeKind,
): PorchEdge[] {
  return porch.outline.map((edge) =>
    side.edgeIds.includes(edge.id) ? withRoofEdgeKind(edge, kind) : edge,
  )
}
