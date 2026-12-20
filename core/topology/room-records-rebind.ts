import type { Project, RoomFaceRef, RoomRecord } from '../model/types'
import { bindRoomRecords, facetHostsOf, holdsAnchor, roomAnchor } from './room-records'
import type { PlanRoom } from './wall-face-records'
import { derivePlanRooms } from './wall-network'
import { floorNetworkFor } from './wall-network-memo'

/** The faces of a room as record faces, each with its side. */
function boundaryOf(room: PlanRoom): RoomFaceRef[] {
  return room.faces.map(({ wallId, side }) => ({ wallId, side }))
}

/** The faces and anchor that bind a record to the room as it is now; no anchor when the room has none. */
export function bindingOfRoom(room: PlanRoom): Pick<RoomRecord, 'boundary' | 'anchor'> {
  const anchor = roomAnchor(room)
  return { boundary: boundaryOf(room), ...(anchor !== undefined && { anchor }) }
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
    const network = floorNetworkFor(floor)
    const rooms = derivePlanRooms(network)
    const records = (project.roomRecords ?? []).filter((record) => record.floorId === floor.id)
    bindRoomRecords(rooms, records, facetHostsOf(network)).recordByRoom.forEach(
      (recordId, roomIndex) => {
        const room = rooms[roomIndex]
        if (room !== undefined) roomByRecord.set(recordId, room)
      },
    )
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

function rebindRecord(record: RoomRecord, room: PlanRoom): RoomRecord {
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
 * Reads networks through floorNetworkFor, so the drawing after an edit reuses them.
 */
export function rebindRoomRecords(project: Project, floorIds: readonly string[]): Project {
  return updateBoundRecords(project, floorIds, rebindRecord)
}

/**
 * Gives each record of these floors that has no anchor its sides and anchor, bound against the
 * floors as they are.
 */
export function anchorUnanchoredRecords(project: Project, floorIds: readonly string[]): Project {
  return updateBoundRecords(project, floorIds, (record, room) => {
    if (record.anchor !== undefined) return record
    const binding = bindingOfRoom(room)
    return binding.anchor === undefined ? record : { ...record, ...binding }
  })
}
