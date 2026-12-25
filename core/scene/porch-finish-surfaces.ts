import type { ElementSceneNode } from '../elements/element-scene-node'
import type { PorchSurfaceRef, SurfaceRef } from '../model/paint'
import type { Porch } from '../model/porch'
import { woundStoredPorch } from '../porch/porch-winding'
import type { PorchSceneNode } from './porch-scene-node'
import type { RoofPlaneNode } from './roof-scene-node'

/** The surfaces a porch draws now, each of which can take a finish. */
export interface PorchFinishSurfaces {
  /** Deck, steps, columns, piers, railing, trim, ceiling, whole roof: those that are drawn. */
  parts: readonly PorchSurfaceRef[]
  /**
   * The whole roof, the lower planes in outline order, the upper planes in outline order, the roof
   * deck. Empty with no roof.
   */
  roofParts: readonly PorchSurfaceRef[]
}

/** A porch node types its surfaces as any surface, though each one is a surface of the porch. */
function isPorchSurface(ref: SurfaceRef): ref is PorchSurfaceRef {
  return 'porchId' in ref
}

function drawnParts(node: PorchSceneNode): SurfaceRef[] {
  const { surfaces } = node
  const hasDeck = node.deck !== undefined
  const hasTreads = node.flights.some((flight) => flight.treads.length > 0)
  return [
    ...(hasDeck ? [surfaces.floor] : []),
    ...(hasTreads ? [surfaces.steps] : []),
    ...(node.columns.length > 0 ? [surfaces.columns] : []),
    ...(node.piers.length > 0 ? [surfaces.piers] : []),
    ...(node.railings.length > 0 ? [surfaces.railing] : []),
    ...(hasDeck ? [surfaces.trim] : []),
    ...(node.ceiling === undefined ? [] : [surfaces.ceiling]),
  ]
}

/** The planes with the roof deck last, a lower plane before an upper one, then in outline order. */
function planesInOutlineOrder(planes: readonly RoofPlaneNode[], porch: Porch): RoofPlaneNode[] {
  const edgeIds = woundStoredPorch(porch).outline.map((edge) => edge.id)
  const deckRank = ({ deck }: RoofPlaneNode): number => (deck === true ? 1 : 0)
  const edgeRank = ({ edgeId }: RoofPlaneNode): number => edgeIds.findIndex((id) => id === edgeId)
  return [...planes].sort(
    (a, b) =>
      deckRank(a) - deckRank(b) || (a.tier ?? 0) - (b.tier ?? 0) || edgeRank(a) - edgeRank(b),
  )
}

/** The surfaces that `node`, the scene node of `porch`, draws. */
export function porchFinishSurfaces(porch: Porch, node: PorchSceneNode): PorchFinishSurfaces {
  const parts = drawnParts(node).filter(isPorchSurface)
  if (node.roof === undefined) return { parts, roofParts: [] }
  const wholeRoof: PorchSurfaceRef = { kind: 'porch-roof', porchId: porch.id }
  const planes = planesInOutlineOrder(node.roof.planes, porch).map((plane) => plane.surface)
  return {
    parts: [...parts, wholeRoof],
    roofParts: [wholeRoof, ...planes.filter(isPorchSurface)],
  }
}

export function isPorchSceneNode(node: ElementSceneNode): node is PorchSceneNode {
  return node.kind === 'porch'
}
