import { pointInPolygon, type FurnitureInstance, type Point } from '../../core'
import { furnitureSymbol } from './draw-furniture'
import { furnitureSelectionKey } from './selected-furniture'

/**
 * The selection key of the topmost placed furniture whose rotated footprint contains the
 * point, or null. Mirrors `hitTestOpenings`: forward iteration so a later
 * (drawn-on-top) item wins, with exact footprint containment and no tolerance band.
 */
export function hitTestFurniture(
  furniture: readonly FurnitureInstance[],
  point: Point,
): string | null {
  let hitKey: string | null = null
  for (const instance of furniture) {
    if (pointInPolygon(point, furnitureSymbol(instance).corners)) {
      hitKey = furnitureSelectionKey(instance.id)
    }
  }
  return hitKey
}
