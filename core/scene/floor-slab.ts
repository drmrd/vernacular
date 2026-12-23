import { floorBelowOf } from '../model/floor-above'
import type { Floor } from '../model/types'

/** Placeholder thickness for a floor slab, in millimeters. A real floor
 *  thickness becomes a layered assembly later (finish floor over substrate over
 *  structure, sharing the construction-profile machinery of the ADR-0034 wall
 *  profiles). Until then this single flat value stands in, and
 *  `floorSlabThickness()` is the one read point that the future assembly will
 *  replace. */
export const DEFAULT_FLOOR_SLAB_THICKNESS_MM = 250

/** A shallower gap between two stories is no floor structure, so the slab keeps its placeholder. */
const MINIMUM_FLOOR_STRUCTURE_DEPTH_MM = 50

/** The single read point for a floor slab's thickness. It takes no argument
 *  today because no model entity carries a per-slab thickness yet. */
export function floorSlabThickness(): number {
  return DEFAULT_FLOOR_SLAB_THICKNESS_MM
}

/** The depth in millimeters from a floor's elevation down to the wall tops of the floor below. */
export function floorStructureDepth(floors: readonly Floor[], floorId: string): number {
  const floor = floors.find((candidate) => candidate.id === floorId)
  const belowId = floor && floorBelowOf(floors, floor)
  const below = floors.find((candidate) => candidate.id === belowId)
  if (floor === undefined || below === undefined) return floorSlabThickness()

  const depth = floor.elevation - (below.elevation + below.defaultCeilingHeight)
  return depth < MINIMUM_FLOOR_STRUCTURE_DEPTH_MM ? floorSlabThickness() : depth
}
