import { pointInPolygon } from '../geometry/polygon'
import { largestRegionInteriorPoint, regionsOutsideRings } from '../geometry/regions-outside-rings'
import { enteredNameOf } from '../model/room-name'
import type { Point, RoomFaceRef, RoomOverride, RoomRecord } from '../model/types'
import { clearHolesOf } from './room-holes'
import type { PlanRoom } from './wall-face-records'
import type { WallNetwork } from './wall-network'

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

/** The drawn wall that each facet of a bay stands on, by the id of the facet. */
export type FacetHosts = ReadonlyMap<string, string>

const NO_FACETS: FacetHosts = new Map()

/** The facets of a network, each with the drawn wall it stands on. */
export function facetHostsOf(network: Pick<WallNetwork, 'walls'>): FacetHosts {
  return new Map(
    network.walls.flatMap(({ id, hostWallId }) =>
      hostWallId === undefined ? [] : [[id, hostWallId]],
    ),
  )
}

/**
 * One when the record's walls are exactly the room's walls, else zero. A facet of a bay counts as
 * its host wall, so a room that grows into a bay keeps its record.
 */
function exactWallSetScore(room: PlanRoom, record: RoomRecord, facetHosts: FacetHosts): number {
  const drawnWallIds = (ids: readonly string[]): Set<string> =>
    new Set(ids.map((id) => facetHosts.get(id) ?? id))
  const recordWallIds = drawnWallIds(record.boundary.map((ref) => ref.wallId))
  const roomWallIds = drawnWallIds(room.wallIds)
  const sameWalls =
    recordWallIds.size === roomWallIds.size && [...roomWallIds].every((id) => recordWallIds.has(id))
  return sameWalls ? 1 : 0
}

export function holdsAnchor(room: PlanRoom, record: RoomRecord): boolean {
  const { anchor } = record
  if (anchor === undefined || !pointInPolygon(anchor, room.clearPolygon)) return false
  return !clearHolesOf(room).some((hole) => pointInPolygon(anchor, hole))
}

function admittedCandidates(
  rooms: readonly PlanRoom[],
  records: readonly RoomRecord[],
  facetHosts: FacetHosts,
): Candidate[] {
  return records.flatMap((record, recordIndex) => {
    const holdsByRoom = rooms.map((room) => holdsAnchor(room, record))
    const anyRoomHoldsAnchor = holdsByRoom.some(Boolean)
    return rooms.flatMap((room, roomIndex) => {
      const score = bindsByWallIdsOnly(record)
        ? exactWallSetScore(room, record, facetHosts)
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

export function bearsEveryFace(room: PlanRoom, record: RoomRecord): boolean {
  return faceScore(room, record) === 1
}

/**
 * Whether the anchor of the record lies in the room or under its walls, and the room bears enough
 * faces of the record to bind it there.
 */
export function bindsAtAnchor(room: PlanRoom, record: RoomRecord): boolean {
  return faceScore(room, record) >= MINIMUM_SCORE_WITH_ANCHOR && anchorUnderWalls(room, record)
}

type BindingKey = Exclude<keyof RoomRecord, keyof RoomOverride>

const BINDING_KEYS: ReadonlySet<string> = new Set<BindingKey>([
  'id',
  'floorId',
  'boundary',
  'anchor',
])

/** Whether a record holds a value in a field of the room. An empty name is no value. */
export function holdsAnyField(record: { readonly name?: string | undefined }): boolean {
  return Object.entries({ ...record, name: enteredNameOf(record.name) }).some(
    ([key, value]) => !BINDING_KEYS.has(key) && value !== undefined,
  )
}

/**
 * Whether the only field of a record is a name with no text. A record with no name at all does not
 * count: it may be kept for a reason of its own.
 */
function holdsOnlyAnEmptyName(record: RoomRecord): boolean {
  return record.name !== undefined && !holdsAnyField(record)
}

/**
 * Binds each record to at most one room. A record that holds only an empty name gives way: it binds
 * after every other record, to a room that is left.
 */
export function bindRoomRecords(
  rooms: readonly PlanRoom[],
  records: readonly RoomRecord[],
  facetHosts: FacetHosts = NO_FACETS,
): RoomBinding {
  const boundRecords = new Set<number>()
  const recordByRoom = new Map<number, string>()
  const assign = (recordIndex: number, recordId: string, roomIndex: number): void => {
    boundRecords.add(recordIndex)
    recordByRoom.set(roomIndex, recordId)
  }
  const candidates = admittedCandidates(rooms, records, facetHosts).sort(byPriority)
  const bindTurn = (takesPart: (recordIndex: number) => boolean): void => {
    for (const { recordIndex, recordId, roomIndex } of candidates) {
      if (!takesPart(recordIndex)) continue
      if (!boundRecords.has(recordIndex) && !recordByRoom.has(roomIndex)) {
        assign(recordIndex, recordId, roomIndex)
      }
    }
    records.forEach((record, recordIndex) => {
      if (!takesPart(recordIndex) || boundRecords.has(recordIndex)) return
      const roomIndex = rooms.findIndex(
        (room, index) => !recordByRoom.has(index) && holdsAnchor(room, record),
      )
      if (roomIndex >= 0) assign(recordIndex, record.id, roomIndex)
    })
  }
  const givesWay = records.map(holdsOnlyAnEmptyName)
  bindTurn((recordIndex) => !givesWay[recordIndex])
  bindTurn((recordIndex) => givesWay[recordIndex] === true)
  const unbound = records.filter((_, index) => !boundRecords.has(index)).map((record) => record.id)
  return { recordByRoom, unbound }
}

/**
 * A point strictly inside the room's clear outline and outside the walls of the rooms in it, on the
 * largest piece of floor, the same for the same room. Undefined when the clear outline has no
 * height or no floor is left, so the room has no interior.
 */
export function roomAnchor(room: PlanRoom): Point | undefined {
  return largestRegionInteriorPoint(regionsOutsideRings(room.clearPolygon, clearHolesOf(room)))
}
