import { describe, expect, it } from 'vitest'
import type { Point, RoomFaceRef, RoomRecord, WallSide } from '../model/types'
import type { PlanRoom } from './wall-face-records'
import { bindRoomRecords } from './room-records'

function face(wallId: string, side: WallSide = 'positive'): { wallId: string; side: WallSide } {
  return { wallId, side }
}

function record(id: string, wallIds: readonly string[], anchor: Point): RoomRecord {
  const boundary: RoomFaceRef[] = wallIds.map((wallId) => ({ wallId, side: 'positive' }))
  return { id, boundary, anchor }
}

const ROOM_DEPTH_MM = 3000
const WALL_THICKNESS_MM = 100
const HALF_WALL_MM = WALL_THICKNESS_MM / 2
const WALL_ON_ANCHOR: Point = { x: 2000, y: 1500 }
const FOUR_FACES = ['south', 'east', 'north', 'west']

function rectangle(
  [left, right]: readonly [number, number],
  [top, bottom]: readonly [number, number],
): Point[] {
  return [
    { x: left, y: top },
    { x: right, y: top },
    { x: right, y: bottom },
    { x: left, y: bottom },
  ]
}

/** A room whose wall bodies reach half a wall thickness past its centerline on every side. */
function walledRoom(leftMm: number, rightMm: number, wallIds: readonly string[]): PlanRoom {
  const clearPolygon = rectangle(
    [leftMm + HALF_WALL_MM, rightMm - HALF_WALL_MM],
    [HALF_WALL_MM, ROOM_DEPTH_MM - HALF_WALL_MM],
  )
  return {
    id: `room:faces:${wallIds.join('|')}:${leftMm}`,
    polygon: rectangle([leftMm, rightMm], [0, ROOM_DEPTH_MM]),
    clearPolygon,
    outerPolygon: rectangle(
      [leftMm - HALF_WALL_MM, rightMm + HALF_WALL_MM],
      [-HALF_WALL_MM, ROOM_DEPTH_MM + HALF_WALL_MM],
    ),
    area: (rightMm - leftMm - WALL_THICKNESS_MM) * (ROOM_DEPTH_MM - WALL_THICKNESS_MM),
    wallIds: [...wallIds],
    faces: wallIds.map((wallId) => face(wallId)),
  }
}

describe('bindRoomRecords when a wall stands on the anchor', () => {
  const anchoredRecord = record('r1', FOUR_FACES, WALL_ON_ANCHOR)

  it('binds a record to the larger of two rooms that share its faces equally when their wall stands on the anchor', () => {
    const west = walledRoom(0, 2030, ['south', 'north', 'west'])
    const east = walledRoom(2030, 4000, ['south', 'north', 'east'])

    const binding = bindRoomRecords([east, west], [anchoredRecord])

    expect(binding.recordByRoom.get(1)).toBe('r1')
    expect(binding.recordByRoom.get(0)).toBeUndefined()
    expect(binding.unbound).toEqual([])
  })

  it('binds a record to the earlier room when the wall stands on the anchor and the two rooms tie on faces and area', () => {
    const west = walledRoom(0, 2000, ['south', 'north', 'west'])
    const east = walledRoom(2000, 4000, ['south', 'north', 'east'])

    const eastFirst = bindRoomRecords([east, west], [anchoredRecord])
    const westFirst = bindRoomRecords([west, east], [anchoredRecord])

    expect(eastFirst.recordByRoom.get(0)).toBe('r1')
    expect(westFirst.recordByRoom.get(0)).toBe('r1')
  })

  it('prefers the room with the larger share of faces when the wall stands on the anchor', () => {
    const west = walledRoom(0, 2020, ['south', 'north', 'west'])
    const largerEast = walledRoom(1960, 4000, ['south', 'east'])

    const binding = bindRoomRecords([largerEast, west], [anchoredRecord])

    expect(binding.recordByRoom.get(1)).toBe('r1')
    expect(binding.recordByRoom.get(0)).toBeUndefined()
  })

  it('does not count the wall on the anchor for a room that bears less than half of the faces', () => {
    const room = walledRoom(0, 2000, ['south'])

    const binding = bindRoomRecords([room], [anchoredRecord])

    expect(binding.recordByRoom.size).toBe(0)
    expect(binding.unbound).toEqual(['r1'])
  })

  it('does not count the wall on the anchor when another room holds the anchor', () => {
    const covered = walledRoom(0, 2000, ['south', 'west'])
    const holder = walledRoom(1500, 2500, ['elsewhere'])

    const binding = bindRoomRecords([covered, holder], [anchoredRecord])

    expect(binding.recordByRoom.get(0)).toBeUndefined()
    expect(binding.recordByRoom.get(1)).toBe('r1')
  })

  it('does not bind through a wall a record that matches no face', () => {
    const room = walledRoom(0, 2000, ['elsewhere'])

    const binding = bindRoomRecords([room], [anchoredRecord])

    expect(binding.recordByRoom.size).toBe(0)
    expect(binding.unbound).toEqual(['r1'])
  })

  it('gives the room to the record whose anchor it holds before a record with a wall on its anchor', () => {
    const room = walledRoom(0, 4000, ['south', 'east', 'north'])
    const underTheWall = record('covered', FOUR_FACES, { x: 20, y: 1500 })
    const inside = record('held', FOUR_FACES, WALL_ON_ANCHOR)

    const binding = bindRoomRecords([room], [underTheWall, inside])

    expect(binding.recordByRoom.get(0)).toBe('held')
    expect(binding.unbound).toEqual(['covered'])
  })
})

describe('bindRoomRecords when an inner wall loop stands on the anchor', () => {
  const INNER_FACES = ['inner-south', 'inner-east', 'inner-north', 'inner-west']
  const INNER_BODY_MM = 50

  /** A loop inside the outer room whose east wall carries the anchor. */
  function innerRoom(): PlanRoom {
    const clear = rectangle(
      [1000 + HALF_WALL_MM, 2000 - HALF_WALL_MM],
      [1000 + HALF_WALL_MM, 2000 - HALF_WALL_MM],
    )
    return {
      id: 'room:faces:inner',
      polygon: rectangle([1000, 2000], [1000, 2000]),
      clearPolygon: clear,
      outerPolygon: rectangle(
        [1000 - INNER_BODY_MM, 2000 + INNER_BODY_MM],
        [1000 - INNER_BODY_MM, 2000 + INNER_BODY_MM],
      ),
      area: 900 * 900,
      wallIds: [...INNER_FACES],
      faces: INNER_FACES.map((wallId) => face(wallId)),
    }
  }

  function outerRoomAround(wallIds: readonly string[]): PlanRoom {
    return {
      ...walledRoom(0, 4000, wallIds),
      holes: [
        rectangle(
          [1000 - INNER_BODY_MM, 2000 + INNER_BODY_MM],
          [1000 - INNER_BODY_MM, 2000 + INNER_BODY_MM],
        ),
      ],
    }
  }

  it('keeps a record on the outer room that bears half of its faces, not the inner room', () => {
    const outer = outerRoomAround(['south', 'east'])
    const binding = bindRoomRecords(
      [innerRoom(), outer],
      [record('r1', FOUR_FACES, WALL_ON_ANCHOR)],
    )

    expect(binding.recordByRoom.get(1)).toBe('r1')
    expect(binding.recordByRoom.get(0)).toBeUndefined()
  })

  it('keeps a record on the outer room that bears all of its faces, whatever the room order', () => {
    const outer = outerRoomAround(FOUR_FACES)
    const binding = bindRoomRecords(
      [outer, innerRoom()],
      [record('r1', FOUR_FACES, WALL_ON_ANCHOR)],
    )

    expect(binding.recordByRoom.get(0)).toBe('r1')
    expect(binding.recordByRoom.get(1)).toBeUndefined()
  })
})
