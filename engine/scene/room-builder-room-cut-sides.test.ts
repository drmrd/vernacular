import { describe, expect, it } from 'vitest'
import type { RoomSceneNode } from '../../core'
import { WIDE_ROOM, rectangleWalls } from '../../core/scene/room-cut-test-support'
import { roomWith } from './room-cut-test-support'
import {
  coincidentFacingSideFaces,
  inwardFacingSideFaces,
  openSideFaceCorners,
  ringLength,
  ringLengthTolerance,
  sideFaceArea,
  sideFaceMismatches,
  slabSideFaces,
  slabThickness,
} from './room-side-face-test-support'

const COURT_MIN = { x: 2000, y: 1000 }
const COURT_SIZE = { width: 2000, depth: 2000 }
const OUTLINE_EDGES = 4

const uncutRooms: ReadonlyArray<readonly [string, RoomSceneNode]> = [
  ['a plain rectangle', roomWith(WIDE_ROOM, [])],
  ['an interior void', roomWith(WIDE_ROOM, [], rectangleWalls('court', COURT_MIN, COURT_SIZE))],
]

describe('buildRoomShell floor slab side faces of a room that no stack cuts', () => {
  it.each(uncutRooms)('has no cut with %s', (_name, room) => {
    expect(room.cut).toBeUndefined()
  })

  it.each(uncutRooms)(
    'sets one inset face along each edge of the outline with %s',
    (_name, room) => {
      expect(slabSideFaces(room)).toHaveLength(OUTLINE_EDGES)
      expect(sideFaceMismatches(room)).toEqual([])
    },
  )

  it.each(uncutRooms)('points every side face out of the slab with %s', (_name, room) => {
    expect(inwardFacingSideFaces(room)).toEqual([])
  })

  it.each(uncutRooms)('closes the ring of side faces at its corners with %s', (_name, room) => {
    expect(openSideFaceCorners(room)).toEqual([])
  })

  it.each(uncutRooms)(
    'has no two side faces facing each other in one plane with %s',
    (_name, room) => {
      expect(coincidentFacingSideFaces(room)).toEqual([])
    },
  )

  it.each(uncutRooms)(
    'has a side area of the outline length times the thickness with %s',
    (_name, room) => {
      const thickness = slabThickness(room)

      expect(thickness).toBeGreaterThan(0)
      expect(Math.abs(sideFaceArea(room) - ringLength(room) * thickness)).toBeLessThanOrEqual(
        ringLengthTolerance(room) * thickness,
      )
    },
  )

  it('builds no side face around an interior void', () => {
    const room = uncutRooms[1]![1]

    expect(room.holes).toHaveLength(1)
    expect(slabSideFaces(room)).toHaveLength(OUTLINE_EDGES)
  })
})
