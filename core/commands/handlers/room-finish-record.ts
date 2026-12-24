import type { Project } from '../../model/types'
import { deriveFloorPlanGeometry } from '../../topology/floor-plan-geometry'
import { holdsAnyField } from '../../topology/room-records'
import { mayRemoveEmptyRoomRecord, recordsWithout } from './empty-room-record'
import { newRoomRecord, type RoomTarget } from './room-commands'

/** Whether the record of the target is stored, after creating it for a room that has none. */
export function ensureRoomRecord(state: Project, target: RoomTarget): boolean {
  const records = state.roomRecords ?? []
  if (records.some((record) => record.id === target.recordId)) return true
  // A room bound to a record has the id of the record here, so a target built before the room got
  // its record finds no room, and the room does not get a second record.
  const roomHasNoRecord = state.floors.some((floor) =>
    deriveFloorPlanGeometry(floor, { records }).rooms.some(
      (room) => room.recordId === undefined && room.id === target.roomId,
    ),
  )
  if (!roomHasNoRecord) return false
  state.roomRecords = [...records, newRoomRecord(state, target)]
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
