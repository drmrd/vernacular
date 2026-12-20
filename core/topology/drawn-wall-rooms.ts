import { drawnBays } from '../bay/bay-placement'
import type { Floor, Project } from '../model/types'
import { deriveFloorPlanGeometry } from './floor-plan-geometry'
import { facetHostsOf } from './room-records'
import { mergeOverride } from './rooms'
import type { PlanRoom } from './wall-face-records'

/** The drawn walls of a room, with each facet of a bay counted as the wall it stands on. */
export function drawnWallIdsOf(room: PlanRoom, facetHosts: ReadonlyMap<string, string>): string {
  return [...new Set(room.wallIds.map((id) => facetHosts.get(id) ?? id))].sort().join(',')
}

/**
 * The rooms of a floor inside its drawn walls, as they are with no bay. A room takes the record of
 * the room that has the same drawn walls with its bays: its custom outline, and whether it is open
 * to the sky. So a record whose anchor lies inside a bay still finds its room.
 */
export function roomsInsideDrawnWalls(project: Project, floor: Floor): readonly PlanRoom[] {
  const withBays = deriveFloorPlanGeometry(floor, { records: project.roomRecords })
  if (drawnBays(floor).length === 0) return withBays.rooms
  const facetHosts = facetHostsOf(withBays.network)
  const roomsByDrawnWalls = new Map(
    withBays.rooms.map((room) => [drawnWallIdsOf(room, facetHosts), room]),
  )
  return deriveFloorPlanGeometry({ ...floor, bays: [] }).rooms.map((room) => {
    const bound = roomsByDrawnWalls.get(drawnWallIdsOf(room, facetHosts))
    const record = project.roomRecords?.find(({ id }) => id === bound?.recordId)
    const recorded = mergeOverride(room, record)
    return bound?.openToSky === true ? { ...recorded, openToSky: true } : recorded
  })
}
