import type { Project } from '../model/types'
import { rebindRoomRecords } from '../topology/room-records-rebind'
import type { CommandHandler } from './command'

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
      const changedFloorIds = state.floors
        .filter((floor) => floor.walls !== wallsBefore.get(floor.id))
        .map((floor) => floor.id)
      if (changedFloorIds.length === 0) return
      const { roomRecords } = rebindRoomRecords(state, changedFloorIds)
      if (roomRecords !== undefined && roomRecords !== state.roomRecords) {
        state.roomRecords = roomRecords
      }
    },
  }
}
