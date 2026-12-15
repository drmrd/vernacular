import { pointInPolygon } from '../geometry/polygon'
import type { Point, Project, RoomFaceRef, RoomRecord } from '../model/types'
import type { PlanRoom } from './wall-face-records'
import { derivePlanRooms } from './wall-network'
import { wallNetworkFor } from './wall-network-memo'

export { ROOM_FACES_ID_PREFIX, ROOM_RECORD_ID_PREFIX, roomIdFromFaces } from './room-ids'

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

/** The x of each crossing of a ring's edges with the horizontal line at `y`, each vertex once. */
function ringCrossings(ring: readonly Point[], y: number): number[] {
  return ring.flatMap((current, index) => {
    const previous = ring[(index + ring.length - 1) % ring.length] ?? current
    if (current.y > y === previous.y > y) return []
    return [previous.x + ((y - previous.y) * (current.x - previous.x)) / (current.y - previous.y)]
  })
}

/**
 * A point strictly inside the room's clear outline and outside its holes: the middle of the widest
 * stretch of room along a horizontal line near half the outline's height. The line runs halfway
 * between two vertex heights, so it passes through no vertex and along no edge. The same room
 * gives the same point. Undefined when the clear outline has no height, so the room has no interior.
 */
export function roomAnchor(room: PlanRoom): Point | undefined {
  const rings = [room.clearPolygon, ...(room.holes ?? [])]
  const vertexHeights = rings.flatMap((ring) => ring.map((point) => point.y))
  const outlineHeights = room.clearPolygon.map((point) => point.y)
  const middle = (Math.min(...outlineHeights) + Math.max(...outlineHeights)) / 2
  const below = Math.max(...vertexHeights.filter((height) => height <= middle))
  const above = Math.min(...vertexHeights.filter((height) => height > middle))
  const y = (below + above) / 2
  const crossings = rings
    .flatMap((ring) => ringCrossings(ring, y))
    .sort((first, second) => first - second)
  const stretches = crossings.flatMap((from, index) =>
    index % 2 === 0 ? [{ from, to: crossings[index + 1] ?? from }] : [],
  )
  if (stretches.length === 0) return undefined
  const widest = stretches.reduce((best, stretch) =>
    stretch.to - stretch.from > best.to - best.from ? stretch : best,
  )
  return { x: (widest.from + widest.to) / 2, y }
}

/** The faces of a room as record faces, each with its side. */
function boundaryOf(room: PlanRoom): RoomFaceRef[] {
  return room.faces.map(({ wallId, side }) => ({ wallId, side }))
}

function sameBoundary(first: readonly RoomFaceRef[], second: readonly RoomFaceRef[]): boolean {
  return (
    first.length === second.length &&
    first.every(
      (face, index) => face.wallId === second[index]?.wallId && face.side === second[index]?.side,
    )
  )
}

/** The room each record of the given floors binds to, by record id, on the floors as they are. */
function roomsOfBoundRecords(project: Project, floorIds: readonly string[]): Map<string, PlanRoom> {
  const roomByRecord = new Map<string, PlanRoom>()
  for (const floor of project.floors.filter((candidate) => floorIds.includes(candidate.id))) {
    const rooms = derivePlanRooms(wallNetworkFor(floor.walls))
    const records = (project.roomRecords ?? []).filter((record) => record.floorId === floor.id)
    bindRoomRecords(rooms, records).recordByRoom.forEach((recordId, roomIndex) => {
      const room = rooms[roomIndex]
      if (room !== undefined) roomByRecord.set(recordId, room)
    })
  }
  return roomByRecord
}

/** The project with each bound record of the given floors updated; the same project when none changed. */
function updateBoundRecords(
  project: Project,
  floorIds: readonly string[],
  update: (record: RoomRecord, room: PlanRoom) => RoomRecord,
): Project {
  const roomByRecord = roomsOfBoundRecords(project, floorIds)
  let changed = false
  const roomRecords = (project.roomRecords ?? []).map((record) => {
    const room = roomByRecord.get(record.id)
    const updated = room === undefined ? record : update(record, room)
    changed ||= updated !== record
    return updated
  })
  return changed ? { ...project, roomRecords } : project
}

function reboundRecord(record: RoomRecord, room: PlanRoom): RoomRecord {
  const { anchor: previousAnchor, ...unanchored } = record
  const faces = boundaryOf(room)
  const boundary = sameBoundary(record.boundary, faces) ? record.boundary : faces
  const anchor =
    previousAnchor !== undefined && holdsAnchor(room, record) ? previousAnchor : roomAnchor(room)
  if (boundary === record.boundary && anchor === previousAnchor) return record
  return anchor === undefined ? { ...unanchored, boundary } : { ...unanchored, boundary, anchor }
}

/**
 * Rewrites the faces and, when it left the room, the anchor of each bound record of these floors.
 * Reads networks through wallNetworkFor.
 */
export function rebindRoomRecords(project: Project, floorIds: readonly string[]): Project {
  return updateBoundRecords(project, floorIds, reboundRecord)
}

/**
 * Gives each record of these floors that has no anchor its sides and anchor, bound against the
 * floors as they are.
 */
export function anchorUnanchoredRecords(project: Project, floorIds: readonly string[]): Project {
  return updateBoundRecords(project, floorIds, (record, room) => {
    if (record.anchor !== undefined) return record
    const anchor = roomAnchor(room)
    return anchor === undefined ? record : { ...record, boundary: boundaryOf(room), anchor }
  })
}
