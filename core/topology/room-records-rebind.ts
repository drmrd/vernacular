import type { Project, RoomFaceRef, RoomRecord } from '../model/types'
import {
  bearsEveryFace,
  bindRoomRecords,
  bindsAtAnchor,
  facetHostsOf,
  holdsAnchor,
  roomAnchor,
  type FacetHosts,
} from './room-records'
import type { PlanRoom } from './wall-face-records'
import { derivePlanRooms } from './wall-network'
import { floorNetworkFor } from './wall-network-memo'

const NO_RECORDS: ReadonlySet<string> = new Set()

/** A room, with the facets that the bays of its floor add to the drawn walls. */
export interface RoomBesideFacets {
  readonly room: PlanRoom
  readonly facetHosts: FacetHosts
}

/** The room that a record is bound to, with every room of its floor. */
interface BoundRoom extends RoomBesideFacets {
  readonly roomsOfFloor: readonly PlanRoom[]
}

/**
 * The faces of a room as record faces, each with its side. The facets of its bays are left out, so
 * a record names the same faces whatever bay is added, changed, or deleted.
 */
function boundaryOf({ room, facetHosts }: RoomBesideFacets): RoomFaceRef[] {
  return room.faces
    .filter(({ wallId }) => !facetHosts.has(wallId))
    .map(({ wallId, side }) => ({ wallId, side }))
}

/** The faces and anchor that bind a record to the room as it is now; no anchor when the room has none. */
export function bindingOfRoom(bound: RoomBesideFacets): Pick<RoomRecord, 'boundary' | 'anchor'> {
  const anchor = roomAnchor(bound.room)
  return { boundary: boundaryOf(bound), ...(anchor !== undefined && { anchor }) }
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
function roomsOfBoundRecords(
  project: Project,
  floorIds: readonly string[],
): Map<string, BoundRoom> {
  const roomByRecord = new Map<string, BoundRoom>()
  for (const floor of project.floors.filter((candidate) => floorIds.includes(candidate.id))) {
    const network = floorNetworkFor(floor)
    const rooms = derivePlanRooms(network)
    const facetHosts = facetHostsOf(network)
    const records = (project.roomRecords ?? []).filter((record) => record.floorId === floor.id)
    bindRoomRecords(rooms, records, facetHosts).recordByRoom.forEach((recordId, roomIndex) => {
      const room = rooms[roomIndex]
      if (room !== undefined) roomByRecord.set(recordId, { room, facetHosts, roomsOfFloor: rooms })
    })
  }
  return roomByRecord
}

/** The project with each bound record of the given floors updated; the same project when none changed. */
function updateBoundRecords(
  project: Project,
  floorIds: readonly string[],
  update: (record: RoomRecord, bound: BoundRoom) => RoomRecord,
): Project {
  const roomByRecord = roomsOfBoundRecords(project, floorIds)
  let changed = false
  const roomRecords = (project.roomRecords ?? []).map((record) => {
    const bound = roomByRecord.get(record.id)
    const updated = bound === undefined ? record : update(record, bound)
    changed ||= updated !== record
    return updated
  })
  return changed ? { ...project, roomRecords } : project
}

function rebindRecord(record: RoomRecord, bound: RoomBesideFacets): RoomRecord {
  const { room } = bound
  const { anchor: previousAnchor, ...unanchored } = record
  const faces = boundaryOf(bound)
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
export function rebindRoomRecords(
  project: Project,
  floorIds: readonly string[],
  /** The records that bind as before and keep their faces and anchor. Left out means none. */
  recordIdsLeftAsStored: ReadonlySet<string> = NO_RECORDS,
): Project {
  return updateBoundRecords(project, floorIds, (record, bound) =>
    recordIdsLeftAsStored.has(record.id) ? record : rebindRecord(record, bound),
  )
}

/**
 * Whether the room that a record is bound to is one part of its old room, and the anchor is in or
 * under a wall of another part. A room that passes across cuts the old room in parts for a while.
 */
function isCutAtAnchor({ room, roomsOfFloor }: BoundRoom, record: RoomRecord): boolean {
  return (
    !bearsEveryFace(room, record) ||
    roomsOfFloor.some((other) => other !== room && bindsAtAnchor(other, record))
  )
}

/**
 * Moves the anchor of each of these records into the room that the record is bound to, and keeps
 * its faces. The anchor can lie elsewhere because another room was moved onto it, or because its own
 * room was moved around or across another room and carried it there. It stays where it is while the
 * old room is cut in parts.
 */
export function returnAnchorsToTheirRooms(
  project: Project,
  floorIds: readonly string[],
  recordIds: ReadonlySet<string>,
): Project {
  return updateBoundRecords(project, floorIds, (record, bound) =>
    !recordIds.has(record.id) || holdsAnchor(bound.room, record) || isCutAtAnchor(bound, record)
      ? record
      : { ...record, ...bindingOfRoom(bound), boundary: record.boundary },
  )
}

/**
 * Gives each record of these floors that has no anchor its sides and anchor, bound against the
 * floors as they are.
 */
export function anchorUnanchoredRecords(project: Project, floorIds: readonly string[]): Project {
  return updateBoundRecords(project, floorIds, (record, bound) => {
    if (record.anchor !== undefined) return record
    const binding = bindingOfRoom(bound)
    return binding.anchor === undefined ? record : { ...record, ...binding }
  })
}
