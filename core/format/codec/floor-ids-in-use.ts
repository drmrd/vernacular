import { surfaceKey } from '../../model/paint'
import type { Project } from '../../model/types'

/** The surfaces whose finish is stored under the id of the floor. */
export const FLOOR_SURFACE_KINDS = ['floor', 'ceiling', 'story-exterior'] as const

const FLOOR_PAINT_PREFIXES = FLOOR_SURFACE_KINDS.map((kind) => surfaceKey({ kind, floorId: '' }))

/** The ids of the floors, and each id that something in the project names a floor by. */
export function floorIdsInUse(project: Project): Set<string | undefined> {
  const { floors, stairs, chimneys = [], roomRecords = [], paint = {} } = project
  return new Set([
    ...floors.map(({ id }) => id),
    ...stairs.flatMap(({ connection }) => [connection.fromFloorId, connection.toFloorId]),
    ...chimneys.map(({ baseFloorId }) => baseFloorId),
    ...roomRecords.map(({ floorId }) => floorId),
    ...Object.keys(paint).flatMap(paintedFloorIds),
  ])
}

/** The floor id in a paint key of a surface of a whole floor, and nothing for the key of another surface. */
function paintedFloorIds(paintKey: string): string[] {
  return FLOOR_PAINT_PREFIXES.filter((prefix) => paintKey.startsWith(prefix)).map((prefix) =>
    paintKey.slice(prefix.length),
  )
}
