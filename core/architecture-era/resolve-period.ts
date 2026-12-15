import type { PeriodId, Project } from '../model/types'
import { roomOverrideOf } from './room-override-of'

/**
 * The effective period of a floor or room:
 * room.periodOverride ?? floor.periodOverride ?? project.period. The effective
 * period is never stored; it is computed from the explicit value at each level.
 * The room key is a record room id (read from its record) or a legacy override key.
 * An unknown floor or room key falls through to the next available level.
 */
export function resolvePeriod(project: Project, floorId: string, roomKey?: string): PeriodId {
  const roomPeriod =
    roomKey === undefined ? undefined : roomOverrideOf(project, roomKey)?.periodOverride
  const floorPeriod = project.floors.find((floor) => floor.id === floorId)?.periodOverride
  return roomPeriod ?? floorPeriod ?? project.meta.period
}
