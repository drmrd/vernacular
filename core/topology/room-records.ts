import { pointInPolygon } from '../geometry/polygon'
import type { RoomFaceRef, RoomRecord, WallSide } from '../model/types'
import type { PlanRoom } from './wall-face-records'

export interface RoomBinding {
  /** The id of the record bound to each room, by room index. */
  readonly recordByRoom: ReadonlyMap<number, string>
  /** The ids of the records that found no room, in input order. */
  readonly unbound: readonly string[]
}

interface Candidate {
  readonly recordIndex: number
  readonly recordId: string
  readonly roomIndex: number
  readonly score: number
  readonly holdsAnchor: boolean
  readonly area: number
}

const MINIMUM_SCORE_WITH_ANCHOR = 0.5

/** Prefix of a room id derived from the wall faces that bound the room. */
export const ROOM_FACES_ID_PREFIX = 'room:faces:'

/** Prefix of a room id that comes from a stored room record. */
export const ROOM_RECORD_ID_PREFIX = 'room:record:'

/**
 * The id of a room bounded by the given wall faces. The id does not depend on
 * the order of the faces.
 */
export function roomIdFromFaces(
  faces: readonly { readonly wallId: string; readonly side: WallSide }[],
): string {
  const keys = faces.map((face) => `${face.wallId}:${face.side}`).sort()
  return ROOM_FACES_ID_PREFIX + keys.join('|')
}

function bearsFace(room: PlanRoom, ref: RoomFaceRef): boolean {
  return room.faces.some(
    (face) => face.wallId === ref.wallId && (ref.side === undefined || face.side === ref.side),
  )
}

function faceScore(room: PlanRoom, record: RoomRecord): number {
  if (record.boundary.length === 0) return 0
  return record.boundary.filter((ref) => bearsFace(room, ref)).length / record.boundary.length
}

function holdsAnchor(room: PlanRoom, record: RoomRecord): boolean {
  const { anchor } = record
  if (anchor === undefined || !pointInPolygon(anchor, room.clearPolygon)) return false
  return !(room.holes ?? []).some((hole) => pointInPolygon(anchor, hole))
}

function admittedCandidates(
  rooms: readonly PlanRoom[],
  records: readonly RoomRecord[],
): Candidate[] {
  return records.flatMap((record, recordIndex) =>
    rooms.flatMap((room, roomIndex) => {
      const score = faceScore(room, record)
      const holds = holdsAnchor(room, record)
      const admitted = score === 1 || (score >= MINIMUM_SCORE_WITH_ANCHOR && holds)
      return admitted
        ? [
            {
              recordIndex,
              recordId: record.id,
              roomIndex,
              score,
              holdsAnchor: holds,
              area: room.area,
            },
          ]
        : []
    }),
  )
}

function byPriority(first: Candidate, second: Candidate): number {
  return (
    second.score - first.score ||
    Number(second.holdsAnchor) - Number(first.holdsAnchor) ||
    second.area - first.area ||
    first.recordIndex - second.recordIndex
  )
}

export function bindRoomRecords(
  rooms: readonly PlanRoom[],
  records: readonly RoomRecord[],
): RoomBinding {
  const boundRecords = new Set<number>()
  const recordByRoom = new Map<number, string>()
  const assign = (recordIndex: number, recordId: string, roomIndex: number): void => {
    boundRecords.add(recordIndex)
    recordByRoom.set(roomIndex, recordId)
  }
  for (const candidate of admittedCandidates(rooms, records).sort(byPriority)) {
    if (!boundRecords.has(candidate.recordIndex) && !recordByRoom.has(candidate.roomIndex)) {
      assign(candidate.recordIndex, candidate.recordId, candidate.roomIndex)
    }
  }
  records.forEach((record, recordIndex) => {
    if (boundRecords.has(recordIndex)) return
    const roomIndex = rooms.findIndex(
      (room, index) => !recordByRoom.has(index) && holdsAnchor(room, record),
    )
    if (roomIndex >= 0) assign(recordIndex, record.id, roomIndex)
  })
  const unbound = records.filter((_, index) => !boundRecords.has(index)).map((record) => record.id)
  return { recordByRoom, unbound }
}
