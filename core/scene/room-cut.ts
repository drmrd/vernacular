import type { Point } from '../model/types'
import { polygonPerimeter } from '../geometry/polygon'
import { regionsArea, subtractFootprints, type PlanRegion } from '../geometry/region-difference'
import { isDegenerateFace } from '../geometry/tolerance'
import type { RoomSceneNode } from './scene-graph'

/** A room's regions after the element footprints on its floor are taken out of them. */
export interface RoomCut {
  /** Cut from the centerline `polygon`. */
  readonly plan: readonly PlanRegion[]
  /** Cut from `clearPolygon`; the room's `area` is the area of these pieces. */
  readonly clear: readonly PlanRegion[]
  /** Cut from `outerPolygon`, which bounds the floor slab. */
  readonly outer: readonly PlanRegion[]
}

/** Whether `footprint` takes more than a sliver within the length tolerance out of `region`. */
function overlapsRegion(footprint: readonly Point[], region: PlanRegion): boolean {
  const takenArea =
    regionsArea(subtractFootprints(region, [])) -
    regionsArea(subtractFootprints(region, [footprint]))
  return !isDegenerateFace(takenArea, polygonPerimeter(footprint))
}

/**
 * The room with each footprint that overlaps it taken out: the regions left over, and their clear
 * area. The outlines the walls give the room stay as they are. A room that no footprint overlaps
 * comes back as the same object.
 */
export function cutRoomNode(
  room: RoomSceneNode,
  footprints: readonly (readonly Point[])[],
): RoomSceneNode {
  const holes = room.holes ?? []
  const outerRegion = { outline: room.outerPolygon ?? room.clearPolygon, holes }
  const overlapping = footprints.filter((footprint) => overlapsRegion(footprint, outerRegion))
  if (overlapping.length === 0) return room
  const clear = subtractFootprints({ outline: room.clearPolygon, holes }, overlapping)
  return {
    ...room,
    area: regionsArea(clear),
    cut: {
      plan: subtractFootprints({ outline: room.polygon, holes }, overlapping),
      clear,
      outer: subtractFootprints(outerRegion, overlapping),
    },
  }
}
