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

function recordsWithout(records: readonly RoomRecord[], recordId: string): RoomRecord[] {
  return records.filter(({ id }) => id !== recordId)
}

/** Whether the room of the record would bind to another stored record if this one went. */
function anotherRecordWouldTakeRoom(
  state: Project,
  record: RoomRecord,
  records: readonly RoomRecord[],
): boolean {
  const floor = state.floors.find(({ id }) => id === record.floorId)
  if (floor === undefined) return false
  const recordIdsByRoom = (bound: readonly RoomRecord[]) =>
    deriveFloorPlanGeometry(floor, { records: bound }).rooms.map((room) => room.recordId)
  const roomIndex = recordIdsByRoom(records).indexOf(record.id)
  return (
    roomIndex >= 0 && recordIdsByRoom(recordsWithout(records, record.id))[roomIndex] !== undefined
  )
}

/**
 * Removes a record that holds no field and no finish. It stays when its room would take another
 * record: two rooms that merged leave a second record set aside, and the room would then show the
 * finish and name of a room that is gone.
 */
export function dropUnusedRoomRecord(state: Project, recordId: string): void {
  const records = state.roomRecords ?? []
  const record = records.find(({ id }) => id === recordId)
  if (record === undefined || holdsAnyField(record)) return
  if (roomRecordHasFinish(state.paint, recordId)) return
  if (anotherRecordWouldTakeRoom(state, record, records)) return
  state.roomRecords = recordsWithout(records, recordId)
}
