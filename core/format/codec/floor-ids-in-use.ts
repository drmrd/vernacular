import type { Project } from '../../model/types'
import { FLOOR_PAINT_KEYS, paintedIds } from './painted-ids'

/** The ids of the floors, and each id that something in the project names a floor by. */
export function floorIdsInUse(project: Project): Set<string | undefined> {
  const { floors, stairs, chimneys = [], roomRecords = [], paint } = project
  return new Set([
    ...floors.map(({ id }) => id),
    ...stairs.flatMap(({ connection }) => [connection.fromFloorId, connection.toFloorId]),
    ...chimneys.map(({ baseFloorId }) => baseFloorId),
    ...roomRecords.map(({ floorId }) => floorId),
    ...paintedIds(paint, FLOOR_PAINT_KEYS),
  ])
}
