import { describe, expect, it } from 'vitest'
import { polygonArea } from '../../core'
import { WIDE_ROOM, WIDE_ROOM_CENTER, rectangleWalls } from '../../core/scene/room-cut-test-support'
import { isCapped, roomWith, slabTopTriangles, trianglesArea } from './room-cut-test-support'

const COURT_MIN = { x: 2000, y: 1000 }
const COURT_SIZE = { width: 2000, depth: 2000 }
const AREA_TOLERANCE_MM2 = 1

describe('buildRoomShell floor slab of a room that no stack cuts', () => {
  it('caps the outer outline of a plain rectangle with its two triangles', () => {
    const room = roomWith(WIDE_ROOM, [])

    expect(room.cut).toBeUndefined()
    expect(slabTopTriangles(room)).toEqual([
      [
        { x: 6057, y: 4057 },
        { x: -57, y: 4057 },
        { x: -57, y: -57 },
      ],
      [
        { x: -57, y: -57 },
        { x: 6057, y: -57 },
        { x: 6057, y: 4057 },
      ],
    ])
  })

  it('leaves an interior void open and caps the floor around it', () => {
    const room = roomWith(WIDE_ROOM, [], rectangleWalls('court', COURT_MIN, COURT_SIZE))
    const triangles = slabTopTriangles(room)
    const floorArea =
      Math.abs(polygonArea(room.outerPolygon ?? room.clearPolygon)) -
      (room.holes ?? []).reduce((total, hole) => total + Math.abs(polygonArea(hole)), 0)

    expect(room.cut).toBeUndefined()
    expect(room.holes).toHaveLength(1)
    expect(isCapped(triangles, WIDE_ROOM_CENTER)).toBe(false)
    expect(isCapped(triangles, { x: 500, y: 500 })).toBe(true)
    expect(Math.abs(trianglesArea(triangles) - floorArea)).toBeLessThan(AREA_TOLERANCE_MM2)
  })
})
