import { isPorchSurface, type PorchSurfaceRef } from '../model/paint'
import type { Porch } from '../model/porch'
import { woundStoredPorch } from '../porch/porch-winding'
import { porchBaseFallback } from './porch-base-fallback'
import { porchFlightSurface } from './porch-node-id'
import type { PorchSceneNode } from './porch-scene-node'
import type { RoofPlaneNode, RoofSceneNode } from './roof-scene-node'

/** The surfaces a porch draws now, each of which can take a finish. */
export interface PorchFinishSurfaces {
  /**
   * The drawn ones of deck, base, steps, columns, piers, railing, trim, ceiling, whole roof, and
   * gutter lining, in this order.
   */
  parts: readonly PorchSurfaceRef[]
  /**
   * The whole roof, the lower planes in outline order, the upper planes in outline order, the roof
   * deck. Empty with no roof.
   */
  roofParts: readonly PorchSurfaceRef[]
  /**
   * The steps as a whole, then each flight that has treads, in the stored order. Empty when no
   * flight has any.
   */
  stepsParts: readonly PorchSurfaceRef[]
}

type HasFinish = (surface: PorchSurfaceRef) => boolean

// With no overhang and no gable edge, a roof has neither eaves nor gables.
function roofDrawsTrim({ soffits, fascias, eaveEnds, gableWalls }: RoofSceneNode): boolean {
  return [soffits, fascias, eaveEnds, gableWalls].some((faces) => faces.length > 0)
}

// The trim draws the beams, the gables and eaves of a roof, and a base that borrows its finish.
function drawsTrim(node: PorchSceneNode, hasFinish: HasFinish): boolean {
  if (node.beams.length > 0) return true
  if (node.roof !== undefined && roofDrawsTrim(node.roof)) return true
  return porchBaseFallback(node) !== undefined && !hasFinish(node.surfaces.base)
}

function drawnFlights({ flights }: PorchSceneNode): PorchSceneNode['flights'] {
  return flights.filter((flight) => flight.treads.length > 0)
}

function drawnStepsParts(node: PorchSceneNode): PorchSurfaceRef[] {
  const { porchId, surfaces } = node
  const drawn = drawnFlights(node)
  if (drawn.length === 0) return []
  return [surfaces.steps, ...drawn.map(({ stepsId }) => porchFlightSurface(porchId, stepsId))]
}

function drawnParts(node: PorchSceneNode, hasFinish: HasFinish): PorchSurfaceRef[] {
  const { surfaces } = node
  const hasDeck = node.deck !== undefined
  return [
    ...(hasDeck ? [surfaces.floor, surfaces.base] : []),
    ...(drawnFlights(node).length > 0 ? [surfaces.steps] : []),
    ...(node.columns.length > 0 ? [surfaces.columns] : []),
    ...(node.piers.length > 0 ? [surfaces.piers] : []),
    ...(node.railings.length > 0 ? [surfaces.railing] : []),
    ...(drawsTrim(node, hasFinish) ? [surfaces.trim] : []),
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

/**
 * The surfaces that `node`, the scene node of `porch`, draws. `hasFinish` tells whether a surface
 * has a finish of its own.
 */
export function porchFinishSurfaces(
  porch: Porch,
  node: PorchSceneNode,
  hasFinish: HasFinish,
): PorchFinishSurfaces {
  const parts = drawnParts(node, hasFinish)
  const stepsParts = drawnStepsParts(node)
  if (node.roof === undefined) return { parts, roofParts: [], stepsParts }
  const wholeRoof: PorchSurfaceRef = { kind: 'porch-roof', porchId: porch.id }
  const hasGutter = Object.keys(node.roof.gutterLiners).length > 0
  const lining: PorchSurfaceRef[] = hasGutter ? [{ kind: 'porch-gutter', porchId: porch.id }] : []
  const planes = planesInOutlineOrder(node.roof.planes, porch).map((plane) => plane.surface)
  return {
    parts: [...parts, wholeRoof, ...lining],
    roofParts: [wholeRoof, ...planes.filter(isPorchSurface)],
    stepsParts,
  }
}
