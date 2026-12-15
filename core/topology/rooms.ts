import { polygonArea } from '../geometry/polygon'
import type { Point, RoomOverride, Wall } from '../model/types'
import { ROOM_ID_PREFIX, roomElementOf, roomIdOfElement, roomKey } from './room-key'
import { derivePlanRooms } from './wall-network'
import { wallNetworkFor } from './wall-network-memo'

export { ROOM_ID_PREFIX, roomElementOf, roomIdOfElement, roomKey }

/** A bounded region of floor enclosed by walls, derived from the wall topology. */
export interface Room {
  /** Stable identifier derived from the faces that bound the room, or taken from its record. */
  id: string
  /** Corner points of the room boundary, in floor-plan space. */
  polygon: Point[]
  /**
   * The centerline `polygon` inset inward by each bounding wall's half effective (construction-profile
   * assembly) thickness: the thickness-aware clear floor area boundary, in floor-plan space.
   */
  clearPolygon: Point[]
  /**
   * The mirror of `clearPolygon`: the centerline `polygon` offset outward by each
   * bounding wall's half effective thickness, tracing the outer wall faces (the gross-area
   * boundary), in floor-plan space.
   */
  outerPolygon: Point[]
  /** Clear (thickness-aware) floor area, in squared millimeters. */
  area: number
  /** Sorted, unique ids of the walls that enclose the room. */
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
}

/**
 * Merge stored overrides onto derived rooms, keyed by `roomKey`. A stored `name`
 * is attached; a stored `customPolygon` replaces the derived polygon and recomputes
 * the area as the non-negative shoelace area. Rooms without a matching override are
 * returned unchanged. An absent `overrides` map returns the input rooms unchanged.
 * Iteration is over `rooms`, so a stale override key never synthesizes a room.
 */
export function applyRoomOverrides<T extends Room>(
  rooms: readonly T[],
  overrides: Readonly<Record<string, RoomOverride>> | undefined,
): T[] {
  if (overrides === undefined) return [...rooms]
  return rooms.map((room) => mergeOverride(room, overrides[roomKey(room)]))
}

/** Apply one room's override, or return it unchanged when there is no override. */
export function mergeOverride<T extends Room>(room: T, override: RoomOverride | undefined): T {
  if (override === undefined) return room
  const merged: T = { ...room }
  if (override.name !== undefined) merged.name = override.name
  if (override.ceilingHeight !== undefined) merged.ceilingHeight = override.ceilingHeight
  if (override.customPolygon !== undefined) {
    merged.polygon = override.customPolygon
    // Copy so `polygon` and `clearPolygon` are not the same array; a later mutation
    // of one must not silently alter the other.
    merged.clearPolygon = [...override.customPolygon]
    // A custom polygon has no per-edge thickness, so the outer boundary mirrors the
    // clear one: a fresh copy of the custom polygon, for the same reason.
    merged.outerPolygon = [...override.customPolygon]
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
