import { describe, expect, it } from 'vitest'
import type { Point, RoomRecord, Wall } from '../model/types'
import { bindRoomRecords } from './room-records'
import {
  CLOSET_POINT,
  ISLAND_POINT,
  closetWalls,
  islandWalls,
  roomHolding,
  stubWalls,
} from './migrated-key-floors-test-support'
import { derivePlanRooms } from './wall-network'
import { wallNetworkFor } from './wall-network-memo'

const RECORD_ID = 'migrated'

/** A record as the migration writes it: the wall ids of an old key, no side and no anchor. */
function migratedRecord(key: string): RoomRecord {
  return { id: RECORD_ID, boundary: key.split('|').map((wallId) => ({ wallId })) }
}

function roomsOf(walls: readonly Wall[]) {
  return derivePlanRooms(wallNetworkFor(walls))
}

function boundRoomIndex(walls: readonly Wall[], key: string): number | undefined {
  const rooms = roomsOf(walls)
  const binding = bindRoomRecords(rooms, [migratedRecord(key)])
  return [...binding.recordByRoom].find(([, recordId]) => recordId === RECORD_ID)?.[0]
}

function indexOfRoomHolding(walls: readonly Wall[], at: Point): number {
  const rooms = roomsOf(walls)
  const room = roomHolding(rooms, at)
  if (room === undefined) throw new Error('expected a room at the point')
  return rooms.indexOf(room)
}

function keyOfRoomHolding(walls: readonly Wall[], at: Point): string {
  return roomsOf(walls)[indexOfRoomHolding(walls, at)]!.wallIds.join('|')
}

describe('a migrated room key binds as the version 18 key matched', () => {
  it('binds a key that holds a dead-end stub to the room with exactly those walls', () => {
    const walls = stubWalls()

    expect(boundRoomIndex(walls, 'east|north|south|stub|west')).toBe(0)
  })

  it('binds the key of a corner closet to the closet, not to the room around it', () => {
    const walls = closetWalls()
    const closetKey = keyOfRoomHolding(walls, CLOSET_POINT)

    expect(boundRoomIndex(walls, closetKey)).toBe(indexOfRoomHolding(walls, CLOSET_POINT))
  })

  it('binds the key of an island room to the island, not to the room around it', () => {
    const walls = islandWalls()
    const islandKey = keyOfRoomHolding(walls, ISLAND_POINT)

    expect(boundRoomIndex(walls, islandKey)).toBe(indexOfRoomHolding(walls, ISLAND_POINT))
  })

  it('leaves a key unbound when its walls leave out a stub that its room has', () => {
    const walls = stubWalls()

    expect(boundRoomIndex(walls, 'east|north|south|west')).toBeUndefined()
  })
})
