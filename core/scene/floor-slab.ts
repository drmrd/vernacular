import { floorBelowOf } from '../model/floor-above'
import type { Floor } from '../model/types'
import type { RoomSceneNode } from './scene-graph'

/** Placeholder slab thickness in millimeters, for a floor with no floor below
 *  it or a gap under the minimum. An upper story takes its depth from
 *  `floorStructureDepth`. A layered assembly (the construction profiles of
 *  ADR-0034) replaces the placeholder later. */
export const DEFAULT_FLOOR_SLAB_THICKNESS_MM = 250

/** Single read point for the thickness of a room's floor slab. A node omits it when no floor lies
 *  below, and then the slab takes the placeholder. */
export function roomSlabThickness(node: RoomSceneNode): number {
  return node.slabThickness ?? floorSlabThickness()
}

/** A shallower gap between two stories is no floor structure, so the slab keeps its placeholder. */
const MINIMUM_FLOOR_STRUCTURE_DEPTH_MM = 50

/** The placeholder only, not the depth of an upper story. It takes no argument
 *  because no model entity carries a per-slab thickness yet. */
export function floorSlabThickness(): number {
  return DEFAULT_FLOOR_SLAB_THICKNESS_MM
}

/** The depth in millimeters from a floor's elevation down to the wall tops of the floor below, or
 *  the placeholder for a gap under the minimum. Undefined when no floor lies below. */
export function floorStructureDepthOverFloorBelow(
  floors: readonly Floor[],
  floor: Floor,
): number | undefined {
  const belowId = floorBelowOf(floors, floor)
  const below = floors.find((candidate) => candidate.id === belowId)
  if (below === undefined) return undefined

  const depth = floor.elevation - (below.elevation + below.defaultCeilingHeight)
  return depth < MINIMUM_FLOOR_STRUCTURE_DEPTH_MM ? floorSlabThickness() : depth
}

/** `floorStructureDepthOverFloorBelow` by floor id, with the placeholder for the lowest floor and
 *  for an unknown id. */
export function floorStructureDepth(floors: readonly Floor[], floorId: string): number {
  const floor = floors.find((candidate) => candidate.id === floorId)
  const depth = floor && floorStructureDepthOverFloorBelow(floors, floor)
  return depth ?? floorSlabThickness()
}
