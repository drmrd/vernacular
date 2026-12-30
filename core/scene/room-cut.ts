import type { RoomCutShape } from '../elements/element-kind'
import type { Point } from '../model/types'
import { planBoundsOf, planBoundsOverlap } from '../geometry/plan-bounds'
import { polygonPerimeter } from '../geometry/polygon'
import { regionsArea, subtractFootprints, type PlanRegion } from '../geometry/region-difference'
import { regionsOutsideRings } from '../geometry/regions-outside-rings'
import { isDegenerateFace, LENGTH_TOLERANCE_MM } from '../geometry/tolerance'
import { clearHolesOf } from '../topology/room-holes'
import { ceilingHeight } from './ceiling-height'
import type { RoomSceneNode } from './scene-graph'

/** A room's regions after the element footprints on its floor are taken out of them. */
export interface RoomCut {
  /** Cut from the centerline `polygon` less `holes`. */
  readonly plan: readonly PlanRegion[]
  /** Cut from `clearPolygon` less `clearHoles`; the room's `area` is the area of these pieces. */
  readonly clear: readonly PlanRegion[]
  /** Cut from `outerPolygon` less `clearHoles`, which bounds the floor slab. */
  readonly outer: readonly PlanRegion[]
  /** As `clear`, but cut only by the elements whose top is above the room's ceiling. */
  readonly ceiling: readonly PlanRegion[]
}

/** Whether `footprint` takes more than a sliver within the length tolerance out of `region`. */
function takesMoreThanASliver(footprint: readonly Point[], region: PlanRegion): boolean {
  const takenArea =
    regionsArea(subtractFootprints(region, [])) -
    regionsArea(subtractFootprints(region, [footprint]))
  return !isDegenerateFace(takenArea, polygonPerimeter(footprint))
}

/** Cheap first test: the exact one runs only for a footprint whose box meets the region's box. */
function overlapsRegion(footprint: readonly Point[], region: PlanRegion): boolean {
  const footprintBounds = planBoundsOf(footprint)
  const regionBounds = planBoundsOf(region.outline)
  const boxesMeet =
    footprintBounds !== null &&
    regionBounds !== null &&
    planBoundsOverlap(footprintBounds, regionBounds)
  return boxesMeet && takesMoreThanASliver(footprint, region)
}

function subtractShapes(
  regions: readonly PlanRegion[],
  shapes: readonly RoomCutShape[],
): PlanRegion[] {
  const footprints = shapes.map(({ footprint }) => footprint)
  return regions.flatMap((region) => subtractFootprints(region, footprints))
}

/** Whether the element goes through the room's ceiling; one that ends at the ceiling does not. */
function risesThroughCeiling(shape: RoomCutShape, room: RoomSceneNode): boolean {
  return shape.top - ceilingHeight(room) > LENGTH_TOLERANCE_MM
}

/**
 * What the cut of these rooms reads from the shapes: each footprint, and for each room whether the
 * shape rises through its ceiling. A shape whose top moves and stays on the same side of every
 * ceiling gives the same key.
 */
export function roomCutKey(
  rooms: readonly RoomSceneNode[],
  shapes: readonly RoomCutShape[],
): string {
  return JSON.stringify(
    shapes.map((shape) => [shape.footprint, rooms.map((room) => risesThroughCeiling(shape, room))]),
  )
}

/**
 * The room with each shape whose footprint overlaps it taken out: the regions left over, and their
 * clear area. The outlines the walls give the room stay as they are. A room that no footprint
 * overlaps comes back as the same object.
 */
export function cutRoomNode(room: RoomSceneNode, shapes: readonly RoomCutShape[]): RoomSceneNode {
  const holes = room.holes ?? []
  const outerOutline = room.outerPolygon ?? room.clearPolygon
  const overlapping = shapes.filter(({ footprint }) =>
    overlapsRegion(footprint, { outline: outerOutline, holes }),
  )
  if (overlapping.length === 0) return room
  const clearHoles = clearHolesOf(room)
  const clearRegions = regionsOutsideRings(room.clearPolygon, clearHoles)
  const clear = subtractShapes(clearRegions, overlapping)
  const throughCeiling = overlapping.filter((shape) => risesThroughCeiling(shape, room))
  return {
    ...room,
    area: regionsArea(clear),
    cut: {
      plan: subtractShapes([{ outline: room.polygon, holes }], overlapping),
      clear,
      outer: subtractShapes(regionsOutsideRings(outerOutline, clearHoles), overlapping),
      ceiling:
        throughCeiling.length === overlapping.length
          ? clear
          : subtractShapes(clearRegions, throughCeiling),
    },
  }
}
