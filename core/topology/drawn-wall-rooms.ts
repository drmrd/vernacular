import { drawnBays } from '../bay/bay-placement'
import type { Floor, Project } from '../model/types'
import { deriveFloorPlanGeometry } from './floor-plan-geometry'
import { facetHostsOf } from './room-records'
import type { PlanRoom } from './wall-face-records'

/** The drawn walls of a room, with each facet of a bay counted as the wall it stands on. */
export function drawnWallIdsOf(room: PlanRoom, facetHosts: ReadonlyMap<string, string>): string {
  return [...new Set(room.wallIds.map((id) => facetHosts.get(id) ?? id))].sort().join(',')
}

/**
 * The rooms of a floor inside its drawn walls, as they are with no bay. A room is open to the sky
 * when the room that has the same drawn walls with its bays is, so a record whose anchor lies inside
 * a bay still finds its room.
 */
export function roomsInsideDrawnWalls(project: Project, floor: Floor): readonly PlanRoom[] {
  const withBays = deriveFloorPlanGeometry(floor, { records: project.roomRecords })
  if (drawnBays(floor).length === 0) return withBays.rooms
  const facetHosts = facetHostsOf(withBays.network)
  const openWallSets = new Set(
    withBays.rooms
      .filter((room) => room.openToSky === true)
      .map((room) => drawnWallIdsOf(room, facetHosts)),
  )
  return deriveFloorPlanGeometry({ ...floor, bays: [] }).rooms.map((room) =>
    openWallSets.has(drawnWallIdsOf(room, facetHosts)) ? { ...room, openToSky: true } : room,
  )
}
