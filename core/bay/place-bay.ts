import { distance } from '../geometry/point'
import { projectOntoPath, wallPath } from '../geometry/wall-path'
import type { Bay } from '../model/bay'
import type { Floor, Point, Wall, WallSide } from '../model/types'
import { deriveFloorPlanGeometry } from '../topology/floor-plan-geometry'
import { floorAsDrawn, slidOntoHostWall } from './bay-placement'
import { checkBayPlace } from './bay-rules'
import { createBay } from './create-bay'

/**
 * The type, the preset, and the id of the bay a point places, whether its side is flipped, and how
 * far the point may lie from a wall.
 */
export interface PlaceBayOptions {
  readonly type?: string
  readonly preset?: string
  readonly id?: string
  /** Takes the side of the wall opposite to the one the bay would take. */
  readonly flipped?: boolean
  /** How far, in millimeters, the point may lie from the nearer face of the wall. Any, if absent. */
  readonly reachMm?: number
}

/** The bay a point places, with the reason it is refused, if it is. */
export type BayPlacement =
  | { readonly bay: Bay; readonly refusal?: string }
  | { readonly bay?: undefined; readonly refusal: 'no-wall' }

function distanceToWall(wall: Wall, point: Point): number {
  return distance(projectOntoPath(wallPath(wall), point).point, point)
}

/** Whether the point lies within the reach of the nearer face of the wall, or inside the wall. */
function isInReach(wall: Wall, point: Point, reachMm: number): boolean {
  return distanceToWall(wall, point) - wall.thickness / 2 <= reachMm
}

function nearestWall(walls: readonly Wall[], point: Point): Wall | undefined {
  return walls.reduce<Wall | undefined>(
    (nearest, wall) =>
      nearest === undefined || distanceToWall(wall, point) < distanceToWall(nearest, point)
        ? wall
        : nearest,
    undefined,
  )
}

/** The sides of the wall that a room of the floor lies along. */
function roomSidesOf(floor: Floor, wall: Wall): Set<WallSide> {
  const rooms = deriveFloorPlanGeometry({ ...floor, bays: [] }).rooms
  return new Set(
    rooms
      .flatMap((room) => room.faces.filter((face) => face.wallId === wall.id))
      .map((face) => face.side),
  )
}

/** The side away from the only room beside the wall, or else the side of the point. */
function baySide(floor: Floor, wall: Wall, offset: number): WallSide {
  const roomSides = roomSidesOf(floor, wall)
  if (roomSides.size === 1) return roomSides.has('positive') ? 'negative' : 'positive'
  return offset >= 0 ? 'positive' : 'negative'
}

function otherSide(side: WallSide): WallSide {
  return side === 'positive' ? 'negative' : 'positive'
}

/**
 * The bay that a point on the plan places on the nearest wall of the floor: on the side away from
 * the room when a room lies along only one side of the wall, else on the side of the point, and
 * slid along the wall to keep clear of both ends. A flipped bay takes the other side, before it is
 * slid and checked, so the rules judge the side it stands on. The bay comes back with the message
 * of the first rule it breaks, so a preview can show it as refused. A point beyond the reach of
 * the nearest wall places none, as if the floor had no wall.
 */
export function placeBay(floor: Floor, point: Point, options: PlaceBayOptions = {}): BayPlacement {
  const { flipped = false, reachMm = Infinity, ...bayOptions } = options
  const hostWall = nearestWall(floor.walls, point)
  if (hostWall === undefined || !isInReach(hostWall, point, reachMm)) return { refusal: 'no-wall' }
  const { along, offset } = projectOntoPath(wallPath(hostWall), point)
  const usualSide = baySide(floor, hostWall, offset)
  const bay = slidOntoHostWall(
    createBay({
      ...bayOptions,
      hostWallId: hostWall.id,
      position: along,
      side: flipped ? otherSide(usualSide) : usualSide,
    }),
    floor,
  )
  const refusal = checkBayPlace(bay, floorAsDrawn(floor))
  return refusal === undefined ? { bay } : { bay, refusal }
}
