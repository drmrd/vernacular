import { drawnBays } from '../bay/bay-placement'
import type { Floor, Point } from '../model/types'
import { drawnWallIdsOf } from './drawn-wall-rooms'
import { facetHostsOf, holdsPoint, roomAnchor } from './room-records'
import type { PlanRoom } from './wall-face-records'
import { derivePlanRooms } from './wall-network'
import { floorNetworkFor, wallNetworkFor } from './wall-network-memo'

/**
 * An interior point of the room that keeps its place when the room's bays are deleted. A room with
 * a bay takes the point from the room that has the same drawn walls with no bay, when that point
 * lies in the room too; any other room takes its own.
 */
export function roomAnchorInDrawnWalls(room: PlanRoom, floor: Floor): Point | undefined {
  if (drawnBays(floor).length === 0) return roomAnchor(room)
  const facetHosts = facetHostsOf(floorNetworkFor(floor))
  const drawnWalls = drawnWallIdsOf(room, facetHosts)
  const drawnRoom = derivePlanRooms(wallNetworkFor(floor.walls)).find(
    (candidate) => drawnWallIdsOf(candidate, facetHosts) === drawnWalls,
  )
  const anchor = drawnRoom === undefined ? undefined : roomAnchor(drawnRoom)
  return anchor !== undefined && holdsPoint(room, anchor) ? anchor : roomAnchor(room)
}
