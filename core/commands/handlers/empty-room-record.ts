import { finishRegionsOfRoom } from '../../model/finish-regions'
import type { Project, RoomRecord } from '../../model/types'
import { roomRecordHasFinish } from '../../paint/room-finish'
import { deriveFloorPlanGeometry } from '../../topology/floor-plan-geometry'

export function recordsWithout(records: readonly RoomRecord[], recordId: string): RoomRecord[] {
  return records.filter(({ id }) => id !== recordId)
}

/** Whether the room of the record would bind to another stored record if this one went. */
function anotherRecordWouldTakeRoom(state: Project, record: RoomRecord): boolean {
  const floor = state.floors.find(({ id }) => id === record.floorId)
  if (floor === undefined) return false
  const records = state.roomRecords ?? []
  const recordIdsByRoom = (bound: readonly RoomRecord[]) =>
    deriveFloorPlanGeometry(floor, { records: bound }).rooms.map((room) => room.recordId)
  const roomIndex = recordIdsByRoom(records).indexOf(record.id)
  return (
    roomIndex >= 0 && recordIdsByRoom(recordsWithout(records, record.id))[roomIndex] !== undefined
  )
}

/**
 * Whether a stored record may go once it holds no field. It stays while a finish or a finish region
 * names it, and when its room would take another record: two rooms that merged leave a second record
 * set aside, and the room would then show the finish and fields of a room that is gone.
 */
export function mayRemoveEmptyRoomRecord(state: Project, record: RoomRecord): boolean {
  return (
    !roomRecordHasFinish(state.paint, record.id) &&
    finishRegionsOfRoom(state, record.id).length === 0 &&
    !anotherRecordWouldTakeRoom(state, record)
  )
}
