import { pointInPolygon } from '../geometry/polygon'
import { regionsArea, subtractFootprints } from '../geometry/region-difference'
import type { Point } from '../model/types'
import type { Room } from './rooms'

/**
 * True when every vertex of `inner.polygon` lies inside `outer.polygon` and the two
 * rooms share no bounding walls. The disjoint-wall guard distinguishes a free-standing
 * inner loop, which becomes a hole, from a room merely subdivided by a shared wall,
 * which the face walk already handles correctly.
 */
function isContainedBy(inner: Room, outer: Room): boolean {
  const outerWalls = new Set(outer.wallIds)
  if (inner.wallIds.some((wallId) => outerWalls.has(wallId))) return false
  return inner.polygon.every((vertex) => pointInPolygon(vertex, outer.polygon))
}

/**
 * The index of the immediate container of `inner`: among all rooms that contain it, the one with
 * the smallest area, so a nested void is punched once at the level it belongs to.
 * Returns `undefined` when no room contains `inner`.
 */
export function immediateContainer(inner: Room, rooms: readonly Room[]): number | undefined {
  let smallest: number | undefined
  rooms.forEach((candidate, index) => {
    if (candidate === inner || !isContainedBy(inner, candidate)) return
    if (smallest === undefined || candidate.area < (rooms[smallest] as Room).area) smallest = index
  })
  return smallest
}

/**
 * The voids of a room's `clearPolygon` and `outerPolygon`. A room made by hand with `holes` only
 * falls back to those.
 */
export function clearHolesOf(room: Pick<Room, 'holes' | 'clearHoles'>): readonly Point[][] {
  return room.clearHoles ?? room.holes ?? []
}

/**
 * Add each contained room to its immediate container as a void: its `polygon` to `holes` and its
 * `outerPolygon` to `clearHoles`. The container's `area` is what is left of its clear polygon
 * outside the outer faces. Contained rooms remain their own derived rooms, unchanged. A room with
 * no holes keeps its fields.
 */
export function assignHoles(
  rooms: readonly Room[],
  containers: readonly (number | undefined)[],
): Room[] {
  const innerRoomsOf = new Map<number, Room[]>()
  for (const [index, inner] of rooms.entries()) {
    const container = containers[index]
    if (container === undefined) continue
    const existing = innerRoomsOf.get(container)
    if (existing !== undefined) {
      existing.push(inner)
    } else {
      innerRoomsOf.set(container, [inner])
    }
  }
  return rooms.map((room, index) => withHoles(room, innerRoomsOf.get(index)))
}

/** Attach both sets of holes and the void-reduced area to a container; pass others through. */
function withHoles(room: Room, innerRooms: readonly Room[] | undefined): Room {
  if (innerRooms === undefined) return room
  const clearHoles = innerRooms.map((inner) => inner.outerPolygon)
  const floor = subtractFootprints({ outline: room.clearPolygon, holes: [] }, clearHoles)
  return {
    ...room,
    holes: innerRooms.map((inner) => inner.polygon),
    clearHoles,
    area: regionsArea(floor),
  }
}
