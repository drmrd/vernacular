import type { Project } from '../../model/types'
import { deriveFloorPlanGeometry, type PlanRoom } from '../../topology/floor-plan-geometry'
import { holdsAnyField } from '../../topology/room-records'
import { mayRemoveEmptyRoomRecord, recordsWithout } from './empty-room-record'
import { newRoomRecord, type RoomTarget } from './room-commands'

/**
 * Whether the target names a room as it is now, after creating the record of a room that has none.
 * A room bound to a record has the id of the record here. So a target built before the room got its
 * record finds no room, and neither does one whose record was set aside by a merge of two rooms.
 */
export function ensureRoomRecord(state: Project, target: RoomTarget): boolean {
  const records = state.roomRecords ?? []
  const isStored = records.some((record) => record.id === target.recordId)
  const isTarget = (room: PlanRoom): boolean =>
    isStored
      ? room.recordId === target.recordId
      : room.recordId === undefined && room.id === target.roomId
  const roomExists = state.floors.some((floor) =>
    deriveFloorPlanGeometry(floor, { records }).rooms.some(isTarget),
  )
  if (!roomExists) return false
  if (!isStored) state.roomRecords = [...records, newRoomRecord(state, target)]
  return true
}

/** Removes a record that holds no field, unless it must stay (see `mayRemoveEmptyRoomRecord`). */
export function dropUnusedRoomRecord(state: Project, recordId: string): void {
  const records = state.roomRecords ?? []
  const record = records.find(({ id }) => id === recordId)
  if (record === undefined || holdsAnyField(record)) return
  if (!mayRemoveEmptyRoomRecord(state, record)) return
  state.roomRecords = recordsWithout(records, recordId)
}
