import { describe, expect, it } from 'vitest'
import { pointInPolygon } from '../geometry/polygon'
import type { Point, RoomFaceRef, RoomRecord } from '../model/types'
import type { WallSide } from '../model/types'
import type { PlanRoom } from './wall-face-records'
import { bindRoomRecords, roomAnchor } from './room-records'

const OUTSIDE_EVERY_ROOM: Point = { x: -50000, y: -50000 }

function face(wallId: string, side: WallSide = 'positive'): { wallId: string; side: WallSide } {
  return { wallId, side }
}

/** A square room at a horizontal slot of its own, so that no two rooms overlap. */
function squareRoom(slot: number, sizeMm: number, wallIds: readonly string[]): PlanRoom {
  const left = slot * 10000
  const ring: Point[] = [
    { x: left, y: 0 },
    { x: left + sizeMm, y: 0 },
    { x: left + sizeMm, y: sizeMm },
    { x: left, y: sizeMm },
  ]
  return {
    id: `room:faces:${wallIds.join('|')}`,
    polygon: ring,
    clearPolygon: ring,
    outerPolygon: ring,
    area: sizeMm * sizeMm,
    wallIds: [...wallIds],
    faces: wallIds.map((wallId) => face(wallId)),
  }
}

function centerOf(room: PlanRoom): Point {
  const first = room.polygon[0]!
  const third = room.polygon[2]!
  return { x: (first.x + third.x) / 2, y: (first.y + third.y) / 2 }
}

function record(id: string, wallIds: readonly string[], anchor: Point): RoomRecord {
  const boundary: RoomFaceRef[] = wallIds.map((wallId) => ({ wallId, side: 'positive' }))
  return { id, boundary, anchor }
}

describe('bindRoomRecords', () => {
  it('binds a record to a room that bounds all of its faces, wherever the anchor lies', () => {
    const rooms = [squareRoom(0, 4000, ['a', 'b', 'c']), squareRoom(1, 4000, ['d'])]

    const binding = bindRoomRecords(rooms, [record('r1', ['a', 'b'], OUTSIDE_EVERY_ROOM)])

    expect(binding.recordByRoom.get(0)).toBe('r1')
    expect(binding.unbound).toEqual([])
  })

  it('binds a record to a room that bounds half of its faces when the room holds the anchor', () => {
    const rooms = [squareRoom(0, 4000, ['a', 'c'])]

    const binding = bindRoomRecords(rooms, [record('r1', ['a', 'b'], centerOf(rooms[0]!))])

    expect(binding.recordByRoom.get(0)).toBe('r1')
    expect(binding.unbound).toEqual([])
  })

  it('leaves a record unbound when a room bounds half of its faces but does not hold the anchor', () => {
    const rooms = [squareRoom(0, 4000, ['a', 'c'])]

    const binding = bindRoomRecords(rooms, [record('r1', ['a', 'b'], OUTSIDE_EVERY_ROOM)])

    expect(binding.recordByRoom.size).toBe(0)
    expect(binding.unbound).toEqual(['r1'])
  })

  it('does not give a record to a neighbor that bounds half of its faces but not its anchor', () => {
    const rooms = [squareRoom(0, 4000, ['a', 'c']), squareRoom(1, 4000, ['z'])]

    const binding = bindRoomRecords(rooms, [record('r1', ['a', 'b'], centerOf(rooms[1]!))])

    expect(binding.recordByRoom.get(0)).toBeUndefined()
    expect(binding.recordByRoom.get(1)).toBe('r1')
  })

  it('takes the pair with the highest score first', () => {
    const rooms = [squareRoom(0, 4000, ['a', 'b'])]
    const halfScore = record('half', ['a', 'x'], centerOf(rooms[0]!))
    const fullScore = record('full', ['a', 'b'], OUTSIDE_EVERY_ROOM)

    const binding = bindRoomRecords(rooms, [halfScore, fullScore])

    expect(binding.recordByRoom.get(0)).toBe('full')
    expect(binding.unbound).toEqual(['half'])
  })

  it('prefers the room that holds the anchor when two rooms score the same', () => {
    const rooms = [squareRoom(0, 6000, ['a']), squareRoom(1, 3000, ['a'])]

    const binding = bindRoomRecords(rooms, [record('r1', ['a'], centerOf(rooms[1]!))])

    expect(binding.recordByRoom.get(1)).toBe('r1')
    expect(binding.recordByRoom.get(0)).toBeUndefined()
  })

  it('prefers the larger room when two rooms score the same and neither holds the anchor', () => {
    const rooms = [squareRoom(0, 3000, ['a']), squareRoom(1, 6000, ['a'])]

    const binding = bindRoomRecords(rooms, [record('r1', ['a'], OUTSIDE_EVERY_ROOM)])

    expect(binding.recordByRoom.get(1)).toBe('r1')
    expect(binding.recordByRoom.get(0)).toBeUndefined()
  })

  it('prefers the earlier record when two records tie for one room', () => {
    const rooms = [squareRoom(0, 4000, ['a'])]
    const earlier = record('zeta', ['a'], OUTSIDE_EVERY_ROOM)
    const later = record('alpha', ['a'], OUTSIDE_EVERY_ROOM)

    const binding = bindRoomRecords(rooms, [earlier, later])

    expect(binding.recordByRoom.get(0)).toBe('zeta')
    expect(binding.unbound).toEqual(['alpha'])
  })

  it('gives a record at most one room', () => {
    const rooms = [squareRoom(0, 4000, ['a']), squareRoom(1, 4000, ['a'])]

    const binding = bindRoomRecords(rooms, [record('r1', ['a'], OUTSIDE_EVERY_ROOM)])

    expect([...binding.recordByRoom.values()]).toEqual(['r1'])
  })

  it('falls back to the room that holds the anchor when no face matches', () => {
    const rooms = [squareRoom(0, 4000, ['a']), squareRoom(1, 4000, ['b'])]

    const binding = bindRoomRecords(rooms, [record('r1', ['gone'], centerOf(rooms[1]!))])

    expect(binding.recordByRoom.get(1)).toBe('r1')
    expect(binding.unbound).toEqual([])
  })

  it('does not fall back to a room that already has a record', () => {
    const rooms = [squareRoom(0, 4000, ['a'])]
    const holder = record('holder', ['a'], OUTSIDE_EVERY_ROOM)
    const stranded = record('stranded', ['gone'], centerOf(rooms[0]!))

    const binding = bindRoomRecords(rooms, [holder, stranded])

    expect(binding.recordByRoom.get(0)).toBe('holder')
    expect(binding.unbound).toEqual(['stranded'])
  })

  it('lists every record that matches no room as unbound', () => {
    const rooms = [squareRoom(0, 4000, ['a'])]
    const records = [
      record('r2', ['gone'], OUTSIDE_EVERY_ROOM),
      record('r1', ['missing'], OUTSIDE_EVERY_ROOM),
    ]

    const binding = bindRoomRecords(rooms, records)

    expect(binding.unbound).toEqual(['r2', 'r1'])
    expect(binding.recordByRoom.size).toBe(0)
  })
})

describe('bindRoomRecords with a room inside another room', () => {
  function containerWithIsland(): { container: PlanRoom; island: PlanRoom } {
    const island = squareRoom(0, 2000, ['inner', 'shared'])
    const outerRing: Point[] = [
      { x: -4000, y: -4000 },
      { x: 6000, y: -4000 },
      { x: 6000, y: 6000 },
      { x: -4000, y: 6000 },
    ]
    const container: PlanRoom = {
      ...squareRoom(0, 10000, ['outer', 'shared']),
      polygon: outerRing,
      clearPolygon: outerRing,
      outerPolygon: outerRing,
      area: 100000000 - island.area,
      holes: [island.polygon],
    }
    return { container, island }
  }

  it('gives a record anchored in the island to the island when both rooms score the same', () => {
    const { container, island } = containerWithIsland()
    const rooms = [container, island]

    const binding = bindRoomRecords(rooms, [record('r1', ['shared'], centerOf(island))])

    expect(binding.recordByRoom.get(1)).toBe('r1')
    expect(binding.recordByRoom.get(0)).toBeUndefined()
  })

  it('falls back to the island, not its container, for a record anchored in the island', () => {
    const { container, island } = containerWithIsland()
    const rooms = [container, island]

    const binding = bindRoomRecords(rooms, [record('r1', ['gone'], centerOf(island))])

    expect(binding.recordByRoom.get(1)).toBe('r1')
    expect(binding.recordByRoom.get(0)).toBeUndefined()
  })
})

describe('bindRoomRecords with a boundary face that names a side', () => {
  function roomWithFaceOn(side: WallSide): PlanRoom {
    return { ...squareRoom(0, 4000, ['a']), faces: [face('a', side)] }
  }

  it.each([
    ['negative', 'positive'],
    ['positive', 'negative'],
  ] as const)(
    'does not match a room whose face for that wall is on the %s side when the record names the %s side',
    (roomSide, recordSide) => {
      const rooms = [roomWithFaceOn(roomSide)]
      const sided: RoomRecord = {
        id: 'r1',
        boundary: [{ wallId: 'a', side: recordSide }],
        anchor: OUTSIDE_EVERY_ROOM,
      }

      const binding = bindRoomRecords(rooms, [sided])

      expect(binding.recordByRoom.size).toBe(0)
      expect(binding.unbound).toEqual(['r1'])
    },
  )

  it.each(['positive', 'negative'] as const)(
    'matches a room whose face for that wall is on the %s side when the record names no side',
    (roomSide) => {
      const rooms = [roomWithFaceOn(roomSide)]
      const sideless: RoomRecord = {
        id: 'r1',
        boundary: [{ wallId: 'a' }],
        anchor: OUTSIDE_EVERY_ROOM,
      }

      const binding = bindRoomRecords(rooms, [sideless])

      expect(binding.recordByRoom.get(0)).toBe('r1')
      expect(binding.unbound).toEqual([])
    },
  )

  it.each(['positive', 'negative'] as const)(
    'matches a room whose face for that wall is on the %s side when the record names that side',
    (side) => {
      const rooms = [roomWithFaceOn(side)]
      const sided: RoomRecord = {
        id: 'r1',
        boundary: [{ wallId: 'a', side }],
        anchor: OUTSIDE_EVERY_ROOM,
      }

      const binding = bindRoomRecords(rooms, [sided])

      expect(binding.recordByRoom.get(0)).toBe('r1')
    },
  )
})

describe('roomAnchor', () => {
  it('puts the anchor inside the clear outline of the room and outside its holes', () => {
    const hole: Point[] = [
      { x: 1500, y: 1000 },
      { x: 2500, y: 1000 },
      { x: 2500, y: 1500 },
      { x: 1500, y: 1500 },
    ]
    const room: PlanRoom = { ...squareRoom(0, 4000, ['a']), holes: [hole] }

    const anchor = roomAnchor(room)!

    expect(pointInPolygon(anchor, room.clearPolygon)).toBe(true)
    expect(pointInPolygon(anchor, hole)).toBe(false)
  })

  it('gives no anchor for a room whose clear outline has no height', () => {
    const flat: Point[] = [
      { x: 50, y: 50 },
      { x: 3950, y: 50 },
      { x: 3950, y: 50 },
      { x: 50, y: 50 },
    ]

    expect(roomAnchor({ ...squareRoom(0, 4000, ['a']), clearPolygon: flat })).toBeUndefined()
  })
})
