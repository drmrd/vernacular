import type { Project } from '../model/types'
import { rebindRoomRecords } from '../topology/room-records-rebind'
import type { CommandHandler } from './command'
import type { CommandRegistry } from './command-registry'

function idsOfFloorsWithReplacedWalls(
  floors: Project['floors'],
  wallsBefore: ReadonlyMap<string, Project['floors'][number]['walls']>,
): string[] {
  return floors
    .filter((floor) => floor.walls !== wallsBefore.get(floor.id))
    .map((floor) => floor.id)
}

/**
 * The handler followed, inside the same command, by rebindRoomRecords for each floor whose walls
 * array the handler replaced, so one undo reverts the wall change and the rebound records together.
 */
export function withRoomRecordBinding<P>(
  handler: CommandHandler<Project, P>,
): CommandHandler<Project, P> {
  return {
    apply(state, params) {
      const wallsBefore = new Map(state.floors.map((floor) => [floor.id, floor.walls]))
      handler.apply(state, params)
      const changedFloorIds = idsOfFloorsWithReplacedWalls(state.floors, wallsBefore)
      if (changedFloorIds.length === 0) return
      const { roomRecords } = rebindRoomRecords(state, changedFloorIds)
      if (roomRecords !== undefined && roomRecords !== state.roomRecords) {
        state.roomRecords = roomRecords
      }
    },
  }
}

/**
 * Wraps every handler already in the registry with withRoomRecordBinding. Call it last: a handler
 * registered afterwards skips the rebind step.
 */
export function bindRoomRecordsInEveryHandler(registry: CommandRegistry<Project>): void {
  for (const type of registry.types()) {
    const handler = registry.handlerFor(type)
    if (handler !== undefined) registry.register(type, withRoomRecordBinding(handler))
  }
}

/** A fresh id for a room record, unique across documents. */
export function newRoomRecordId(): string {
  return globalThis.crypto.randomUUID()
}
