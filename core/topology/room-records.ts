import { interiorPoint } from '../geometry/interior-point'
import { pointInPolygon } from '../geometry/polygon'
import type { Point, RoomFaceRef, RoomRecord } from '../model/types'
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

function bearsFace(room: PlanRoom, ref: RoomFaceRef): boolean {
  return room.faces.some(
    (face) => face.wallId === ref.wallId && (ref.side === undefined || face.side === ref.side),
  )
}

function faceScore(room: PlanRoom, record: RoomRecord): number {
  if (record.boundary.length === 0) return 0
  return record.boundary.filter((ref) => bearsFace(room, ref)).length / record.boundary.length
}

/**
 * A record with no anchor and no face with a side, so it binds by wall ids alone. The version 19
 * migration writes this shape; a hand-written record of the same shape binds the same way.
 */
function bindsByWallIdsOnly(record: RoomRecord): boolean {
  return record.anchor === undefined && record.boundary.every((ref) => ref.side === undefined)
}

/** One when the record's walls are exactly the room's walls, else zero. */
function exactWallSetScore(room: PlanRoom, record: RoomRecord): number {
  const wallIds = new Set(record.boundary.map((ref) => ref.wallId))
  return wallIds.size === room.wallIds.length && room.wallIds.every((id) => wallIds.has(id)) ? 1 : 0
}

export function holdsAnchor(room: PlanRoom, record: RoomRecord): boolean {
  const { anchor } = record
  if (anchor === undefined || !pointInPolygon(anchor, room.clearPolygon)) return false
  return !(room.holes ?? []).some((hole) => pointInPolygon(anchor, hole))
}

function admittedCandidates(
  rooms: readonly PlanRoom[],
  records: readonly RoomRecord[],
): Candidate[] {
  return records.flatMap((record, recordIndex) => {
    const holdsByRoom = rooms.map((room) => holdsAnchor(room, record))
    const anyRoomHoldsAnchor = holdsByRoom.some(Boolean)
    return rooms.flatMap((room, roomIndex) => {
      const score = bindsByWallIdsOnly(record)
        ? exactWallSetScore(room, record)
        : faceScore(room, record)
      const holds = holdsByRoom[roomIndex] ?? false
      const admitted =
        score === 1 ||
        (score >= MINIMUM_SCORE_WITH_ANCHOR &&
          (holds || (!anyRoomHoldsAnchor && anchorUnderWalls(room, record))))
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
    })
  })
}

function anchorUnderWalls(room: PlanRoom, record: RoomRecord): boolean {
  return record.anchor !== undefined && pointInPolygon(record.anchor, room.outerPolygon)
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

/**
 * A point strictly inside the room's clear outline and outside its holes, the same for the same
 * room. Undefined when the clear outline has no height, so the room has no interior.
 */
export function roomAnchor(room: PlanRoom): Point | undefined {
  return interiorPoint(room.clearPolygon, room.holes)
}
