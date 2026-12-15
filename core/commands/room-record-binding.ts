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

function idsOfFloorsWithUnanchoredRecords(project: Project): string[] {
  const floorIds = new Set<string>()
  for (const { anchor, floorId } of project.roomRecords ?? []) {
    if (anchor === undefined && floorId !== undefined) floorIds.add(floorId)
  }
  return [...floorIds]
}

/**
 * The handler, preceded by anchoring the unanchored records and followed by rebindRoomRecords for
 * each floor whose walls array the handler replaced, all inside the same command, so one undo
 * reverts the anchoring, the wall change and the rebound records together.
 */
export function withRoomRecordBinding<P>(
  handler: CommandHandler<Project, P>,
): CommandHandler<Project, P> {
  return {
    apply(state, params) {
      const unanchoredFloorIds = idsOfFloorsWithUnanchoredRecords(state)
      const recordsBefore = state.roomRecords
      const anchoredRecords =
        unanchoredFloorIds.length === 0
          ? undefined
          : anchorUnanchoredRecords(state, unanchoredFloorIds).roomRecords
      const wallsBefore = new Map(state.floors.map((floor) => [floor.id, floor.walls]))
      handler.apply(state, params)
      const changedFloorIds = idsOfFloorsWithReplacedWalls(state.floors, wallsBefore)
      if (changedFloorIds.length === 0) return
      const editedUnanchoredFloor = changedFloorIds.some((id) => unanchoredFloorIds.includes(id))
      if (
        editedUnanchoredFloor &&
        anchoredRecords !== undefined &&
        state.roomRecords === recordsBefore
      ) {
        state.roomRecords = anchoredRecords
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
