import type { Project } from '../model/types'
import { anchorUnanchoredRecords, rebindRoomRecords } from '../topology/room-records-rebind'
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
 * The handler followed by rebindRoomRecords for each floor whose walls array the handler replaced,
 * all inside the same command, so one undo reverts the wall change and the rebound records
 * together. When the handler leaves roomRecords alone and an unanchored record sits on an edited
 * floor, the unanchored records of the edited floors are anchored against the walls from before the
 * edit, before the rebind; one undo reverts that as well. Other floors keep their records untouched.
 */
export function withRoomRecordBinding<P>(
  handler: CommandHandler<Project, P>,
): CommandHandler<Project, P> {
  return {
    apply(state, params) {
      const recordsBefore = state.roomRecords
      const floorsBefore = state.floors
      const wallsBefore = new Map(floorsBefore.map((floor) => [floor.id, floor.walls]))
      handler.apply(state, params)
      const changedFloorIds = idsOfFloorsWithReplacedWalls(state.floors, wallsBefore)
      if (changedFloorIds.length === 0) return
      const editedFloorHasUnanchoredRecord = (recordsBefore ?? []).some(
        ({ anchor, floorId }) =>
          anchor === undefined && changedFloorIds.some((id) => id === floorId),
      )
      if (state.roomRecords === recordsBefore && editedFloorHasUnanchoredRecord) {
        const anchored = anchorUnanchoredRecords(
          { ...state, floors: floorsBefore },
          changedFloorIds,
        )
        if (anchored.roomRecords !== undefined) state.roomRecords = anchored.roomRecords
      }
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
export function bindRoomRecordsInEveryHandler<Commands>(
  registry: CommandRegistry<Project, Commands>,
): void {
  for (const type of registry.types()) {
    const handler = registry.handlerFor(type)
    if (handler !== undefined) registry.registerUntyped(type, withRoomRecordBinding(handler))
  }
}

/** A fresh id for a room record, unique across documents. */
export function newRoomRecordId(): string {
  return globalThis.crypto.randomUUID()
}
