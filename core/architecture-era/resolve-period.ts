import type { PeriodId, Project } from '../model/types'
import { roomOverrideOf } from './room-override-of'

/**
 * The effective period of a floor or room:
 * room.periodOverride ?? floor.periodOverride ?? project.period. The effective
 * period is never stored; it is computed from the explicit value at each level.
 * The room id is a record room id; its override is read from its record.
 * An unknown floor or room id falls through to the next available level.
 */
export function resolvePeriod(project: Project, floorId: string, roomId?: string): PeriodId {
  const roomPeriod =
    roomId === undefined ? undefined : roomOverrideOf(project, roomId)?.periodOverride
  const floorPeriod = project.floors.find((floor) => floor.id === floorId)?.periodOverride
  return roomPeriod ?? floorPeriod ?? project.meta.period
}
