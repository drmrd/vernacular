import { polygonArea } from '../geometry/polygon'
import type { PlanEdge } from '../geometry/ring-edges'
import { enteredNameOf } from '../model/room-name'
import type { Point, RoomOverride, Wall, WallSide } from '../model/types'
import { ROOM_ID_PREFIX, roomElementOf, roomIdOfElement, roomKey } from './room-key'
import { derivePlanRooms } from './wall-network'
import { wallNetworkFor } from './wall-network-memo'

export { ROOM_ID_PREFIX, roomElementOf, roomIdOfElement, roomKey }

/** The wall that one side of a room's centerline `polygon` runs along. */
export interface OutlineWall {
  readonly wallId: string
  /** The side of the wall that looks away from the room. */
  readonly outwardSide: WallSide
  /**
   * How far outside the side of `polygon` the side of `outerPolygon` lies, in mm: half the wall's
   * effective thickness, or 0 where another room lies along the wall's other side.
   */
  readonly outsetMm: number
  /**
   * The side of `outerPolygon` that runs along the outward face of this wall. Absent on a side
   * between two rooms, and on a piece of wall that is buried in others and has no side of its own.
   */
  readonly outerSide?: PlanEdge
}

/** A bounded region of floor enclosed by walls, derived from the wall topology. */
export interface Room {
  /** Stable identifier derived from the faces that bound the room, or taken from its record. */
  id: string
  /** Corner points of the room boundary, in floor-plan space. */
  polygon: Point[]
  /**
   * The drawn faces of the bounding walls toward the room, each half the wall's effective
   * (construction-profile assembly) thickness inside the centerline `polygon`: the thickness-aware
   * clear floor area boundary, in floor-plan space. Where two walls step, it has two points.
   */
  clearPolygon: Point[]
  /**
   * The mirror of `clearPolygon`: the centerline `polygon` offset outward by each
   * bounding wall's half effective thickness, tracing the outer wall faces (the gross-area
   * boundary), in floor-plan space.
   */
  outerPolygon: Point[]
  /**
   * The wall behind each side of `polygon`, in step with its sides. Absent on a room with a custom
   * polygon, whose sides follow no wall.
   */
  outlineWalls?: readonly OutlineWall[]
  /** Clear (thickness-aware) floor area, in squared millimeters. */
  area: number
  /**
   * Sorted, unique ids of the walls that enclose the room, dead-end stubs included. This is a
   * compatibility contract: migrated version 18 room keys bind against this exact set.
   */
  wallIds: string[]
  /**
   * User-entered display name merged in from a stored `RoomOverride`. Absent on a
   * freshly derived room; single-sourced with `RoomSceneNode.name` in a later task.
   */
  name?: string
  /**
   * Ceiling height in millimeters merged in from a stored `RoomOverride`. Absent on a
   * freshly derived room, where the host floor's `defaultCeilingHeight` applies instead.
   */
  ceilingHeight?: number
  /**
   * Interior void rings, each a closed ring of corner points in floor-plan space,
   * in the same frame as `polygon`. Present only on a room that contains a
   * free-standing inner loop (a courtyard, light well, or chimney mass); a room
   * with no interior void omits the field entirely.
   */
  holes?: Point[][]
  /**
   * The outer faces of the walls of each room inside this one, in the order of `holes`: the voids of
   * `clearPolygon` and `outerPolygon`. These rings can overlap each other, pass the outline, or hold
   * it whole. Absent where `holes` is absent.
   */
  clearHoles?: Point[][]
}

/** Apply one room's override, or return it unchanged when there is no override. */
export function mergeOverride<T extends Room>(room: T, override: RoomOverride | undefined): T {
  if (override === undefined) return room
  const merged: T = { ...room }
  const name = enteredNameOf(override.name)
  if (name !== undefined) merged.name = name
  if (override.ceilingHeight !== undefined) merged.ceilingHeight = override.ceilingHeight
  if (override.customPolygon !== undefined) {
    merged.polygon = override.customPolygon
    // Copy so `polygon` and `clearPolygon` are not the same array; a later mutation
    // of one must not silently alter the other.
    merged.clearPolygon = [...override.customPolygon]
    // A custom polygon has no per-edge thickness, so the outer boundary mirrors the
    // clear one: a fresh copy of the custom polygon, for the same reason.
    merged.outerPolygon = [...override.customPolygon]
    delete merged.outlineWalls
    merged.area = Math.abs(polygonArea(override.customPolygon))
  }
  return merged
}

/**
 * Derive rooms from a set of walls by enumerating the bounded faces of the wall
 * graph. See the design specification, section 3.2 ("Rooms are derived from wall
 * topology"). Each closed loop of walls becomes one room. The objects are `PlanRoom`s, so each
 * also carries the wall faces that bound it. The array is new on each call, but the rooms in it
 * are shared with the wall network memo and with every later call for the same wall list, so a
 * caller must copy a room before it changes one.
 */
export function deriveRooms(walls: readonly Wall[]): Room[] {
  return [...derivePlanRooms(wallNetworkFor(walls))]
}
