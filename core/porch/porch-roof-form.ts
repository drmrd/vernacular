import type { Porch, PorchEdge, PorchRoof } from '../model/porch'
import type { RoofEdge, RoofEdgeKind } from '../model/roof'
import type { PeriodId } from '../model/types'
import { edgeKindsForForm, roofFormOf, roofFormsFor, type RoofForm } from '../roof/roof-form'
import { withoutGutter } from '../roof/stray-gutters'
import { porchMansardRoof, porchPlainRoof } from './porch-mansard-roof'
import { defaultRoofEdgeKind, isOpenEave, porchRoof } from './porch-roof'
import type { PorchRoofSide } from './porch-roof-bodies'
import { woundStoredPorch } from './porch-winding'

/** The edges of a porch roof of one body, or undefined for a porch with no roof or several bodies. */
function edgesOfOneBody(porch: Porch): RoofEdge[] | undefined {
  return porchRoof(woundStoredPorch(porch))?.outline
}

/**
 * An edge with the roof edge kind, which is stored only where it is not the default of the edge. A
 * gutter left on an edge that is no open eave reads as absent, so it does not come back when the
 * edge becomes an eave.
 */
function withRoofEdgeKind(edge: PorchEdge, kind: RoofEdgeKind): PorchEdge {
  const kept = isOpenEave(edge) ? edge : withoutGutter(edge)
  const changed: PorchEdge = { ...kept, roofEdge: kind }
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
  return openEdges.every(isOpenEave) ? 'hip' : 'mixed'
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

/** A form a porch roof can take, or a mansard: a hip whose slopes break once. */
export type PorchRoofShape = RoofForm | 'mansard'

/** The shapes a porch roof can take: its forms, with Mansard right after Hip. */
export function porchRoofShapes(porch: Porch): PorchRoofShape[] {
  return porchRoofForms(porch).flatMap((form) => (form === 'hip' ? ['hip', 'mansard'] : [form]))
}

/** The shape the porch roof reads as: a profile on hip edges is a mansard, on any other edges mixed. */
export function porchRoofShapeOf(porch: Porch): PorchRoofShape | 'mixed' {
  const form = porchRoofFormOf(porch)
  if (porch.roof?.profile === undefined) return form
  return form === 'hip' ? 'mansard' : 'mixed'
}

/** What a press on a shape stores: the outline, which carries the roof edge kinds, and the roof. */
export interface PorchRoofFormChange {
  outline: PorchEdge[]
  roof: PorchRoof
}

/**
 * The outline and the roof a change to the shape gives (ADR-0290 decision 7). Mansard takes the
 * porch mansard of the period; a plain shape drops a profile for the period's plain porch roof and
 * otherwise keeps the roof. A porch with no roof throws.
 */
export function porchRoofFormChange(
  porch: Porch,
  shape: PorchRoofShape,
  period: PeriodId,
): PorchRoofFormChange {
  const { roof } = porch
  if (roof === undefined) throw new Error(`Porch ${porch.id} has no roof to change the shape of`)
  const outline = porchOutlineForForm(porch, shape === 'mansard' ? 'hip' : shape)
  if (shape === 'mansard') return { outline, roof: porchMansardRoof(period, roof) }
  return { outline, roof: roof.profile === undefined ? roof : porchPlainRoof(period) }
}
