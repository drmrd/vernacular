import type { PorchSurfaceRef } from '../model/paint'
import { porchMaterialFor } from '../registries/porch-materials'
import type { PorchSceneNode } from './porch-scene-node'

/**
 * The surface whose finish the base of a porch deck draws while it has none of its own: the trim
 * on wood. Undefined for the base of another material and for a porch that draws no deck.
 */
export function porchBaseFallback(node: PorchSceneNode): PorchSurfaceRef | undefined {
  const { deck, surfaces } = node
  if (deck === undefined) return undefined
  return porchMaterialFor(deck.material).baseTakesTrimFinish ? surfaces.trim : undefined
}
