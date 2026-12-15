import { describe, expect, it } from 'vitest'
import type { Point, RoomFaceRef, RoomRecord, Wall } from '../model/types'
import { bindRoomRecords } from './room-records'
import {
  CLOSET_POINT,
  ISLAND_POINT,
  STUB_ROOM_POINT,
  closetWalls,
  islandWalls,
  roomHolding,
  stubWalls,
} from './migrated-key-floors-test-support'
import { derivePlanRooms } from './wall-network'
import { wallNetworkFor } from './wall-network-memo'

const RECORD_ID = 'migrated'

function recordOf(boundary: readonly RoomFaceRef[]): RoomRecord {
  return { id: RECORD_ID, boundary }
}

/** A record as the migration writes it: the wall ids of an old key, no side and no anchor. */
function migratedRecord(key: string): RoomRecord {
  return recordOf(key.split('|').map((wallId) => ({ wallId })))
}

function roomsOf(walls: readonly Wall[]) {
  return derivePlanRooms(wallNetworkFor(walls))
}

type Rooms = ReturnType<typeof roomsOf>

function boundRoomIndex(rooms: Rooms, record: RoomRecord): number | undefined {
  const binding = bindRoomRecords(rooms, [record])
  return [...binding.recordByRoom].find(([, recordId]) => recordId === RECORD_ID)?.[0]
}

function indexOfRoomHolding(rooms: Rooms, at: Point): number {
  const room = roomHolding(rooms, at)
  if (room === undefined) throw new Error('expected a room at the point')
  return rooms.indexOf(room)
}

function keyOfRoomHolding(rooms: Rooms, at: Point): string {
  return rooms[indexOfRoomHolding(rooms, at)]!.wallIds.join('|')
}

describe('a migrated room key binds as the version 18 key matched', () => {
  it('binds a key that holds a dead-end stub to the room with exactly those walls', () => {
    const rooms = roomsOf(stubWalls())

    expect(boundRoomIndex(rooms, migratedRecord('east|north|south|stub|west'))).toBe(
      indexOfRoomHolding(rooms, STUB_ROOM_POINT),
    )
  })

  it('binds the key of a corner closet to the closet, not to the room around it', () => {
    const rooms = roomsOf(closetWalls())
    const closetKey = keyOfRoomHolding(rooms, CLOSET_POINT)

    expect(boundRoomIndex(rooms, migratedRecord(closetKey))).toBe(
      indexOfRoomHolding(rooms, CLOSET_POINT),
    )
  })

  it('binds the key of an island room to the island, not to the room around it', () => {
    const rooms = roomsOf(islandWalls())
    const islandKey = keyOfRoomHolding(rooms, ISLAND_POINT)

    expect(boundRoomIndex(rooms, migratedRecord(islandKey))).toBe(
      indexOfRoomHolding(rooms, ISLAND_POINT),
    )
  })

  it.each([
    ['a corner closet', closetWalls],
    ['an island room', islandWalls],
  ])(
    'binds the key of each room of %s to that room, whatever its place in the order',
    (_, make) => {
      const rooms = roomsOf(make())

      rooms.forEach((room, index) => {
        expect(boundRoomIndex(rooms, migratedRecord(room.wallIds.join('|')))).toBe(index)
      })
    },
  )

  it('leaves a key unbound when its walls leave out a stub that its room has', () => {
    const rooms = roomsOf(stubWalls())

    expect(boundRoomIndex(rooms, migratedRecord('east|north|south|west'))).toBeUndefined()
  })

  it('leaves a key unbound when its walls are some but not all of the walls of any room', () => {
    const rooms = roomsOf(closetWalls())
    const closetWallIds = rooms[indexOfRoomHolding(rooms, CLOSET_POINT)]!.wallIds

    expect(boundRoomIndex(rooms, migratedRecord(closetWallIds.slice(1).join('|')))).toBeUndefined()
  })
})

describe('a room record with a side on a face binds by the share of its faces a room bears', () => {
  it('binds a record with sided faces and no anchor through its faces on a room with a stub', () => {
    const rooms = roomsOf(stubWalls())
    const facesWithoutStub = rooms[0]!.faces.filter((face) => face.wallId !== 'stub')

    expect(boundRoomIndex(rooms, recordOf(facesWithoutStub))).toBe(0)
  })

  it('binds a record with sided and side-less faces by its faces, not by its exact wall set', () => {
    const rooms = roomsOf(closetWalls())
    const closet = rooms[indexOfRoomHolding(rooms, CLOSET_POINT)]!
    const around = rooms.find((room) => room !== closet)!
    const [first, ...rest] = closet.wallIds.map(
      (wallId) => around.faces.find((face) => face.wallId === wallId)!,
    )
    const boundary: RoomFaceRef[] = [{ wallId: first!.wallId }, ...rest]

    expect(new Set(boundary.map((ref) => ref.wallId))).toEqual(new Set(closet.wallIds))
    expect(boundRoomIndex(rooms, recordOf(boundary))).toBe(rooms.indexOf(around))
  })
})
