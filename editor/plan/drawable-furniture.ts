import type { FurnitureInstance } from '../../core'
import type { DrawableFurniture } from './draw-furniture'
import { furnitureSelectionKey } from './selected-furniture'

/**
 * Pair each furniture instance with whether the selection set contains its selection key.
 * Coverage path feeding `drawPlan`, mirroring `toDrawableOpenings`.
 */
export function toDrawableFurniture(
  furniture: readonly FurnitureInstance[],
  selectedIds: ReadonlySet<string>,
): DrawableFurniture[] {
  return furniture.map((instance) => ({
    instance,
    selected: selectedIds.has(furnitureSelectionKey(instance.id)),
  }))
}
