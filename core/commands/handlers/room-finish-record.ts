import type { Project, RoomRecord } from '../../model/types'
import { roomRecordHasFinish } from '../../paint/room-finish'
import { deriveFloorPlanGeometry } from '../../topology/floor-plan-geometry'
import { holdsAnyField } from '../../topology/room-records'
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

/** Whether the room of the record would bind to another stored record if this one went. */
function anotherRecordWouldTakeRoom(
  state: Project,
  recordId: string,
  otherRecords: readonly RoomRecord[],
): boolean {
  return state.floors.some((floor) => {
    const roomsWithoutRecord = deriveFloorPlanGeometry(floor, { records: otherRecords }).rooms
    return deriveFloorPlanGeometry(floor, { records: state.roomRecords }).rooms.some(
      (room, index) =>
        room.recordId === recordId && roomsWithoutRecord[index]?.recordId !== undefined,
    )
  })
}

/** Removes a record that holds no field and no finish, unless its room would take another record. */
export function dropUnusedRoomRecord(state: Project, recordId: string): void {
  const records = state.roomRecords ?? []
  const record = records.find(({ id }) => id === recordId)
  if (record === undefined || holdsAnyField(record)) return
  if (roomRecordHasFinish(state.paint, recordId)) return
  const otherRecords = records.filter(({ id }) => id !== recordId)
  if (anotherRecordWouldTakeRoom(state, recordId, otherRecords)) return
  state.roomRecords = otherRecords
}
