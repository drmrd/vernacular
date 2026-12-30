import type { Project } from '../../model/types'
import { FLOOR_PAINT_KEYS } from '../../paint/floor-paint-keys'
import { paintedIds } from './painted-ids'

/** The ids of the floors, and each id that something in the project names a floor by. */
export function floorIdsInUse(project: Project): Set<string | undefined> {
  const { floors, stairs, chimneys = [], roomRecords = [], finishRegions = [], paint } = project
  return new Set([
    ...floors.map(({ id }) => id),
    ...stairs.flatMap(({ connection }) => [connection.fromFloorId, connection.toFloorId]),
    ...chimneys.map(({ baseFloorId }) => baseFloorId),
    ...roomRecords.map(({ floorId }) => floorId),
    ...finishRegions.flatMap(({ scope }) => (scope.kind === 'room' ? [] : [scope.floorId])),
    ...paintedIds(paint, FLOOR_PAINT_KEYS),
  ])
}
