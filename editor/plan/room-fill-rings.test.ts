import { describe, expect, it } from 'vitest'
import type { PlanRegion, Point, RoomCut, RoomSceneNode } from '../../core'
import { rectangleRoom } from './draw-plan-test-fixtures'
import { roomFillRings } from './room-fill-rings'

function square(min: Point, size: number): Point[] {
  return [
    min,
    { x: min.x + size, y: min.y },
    { x: min.x + size, y: min.y + size },
    { x: min.x, y: min.y + size },
  ]
}

const FIRST_VOID = square({ x: 500, y: 500 }, 400)
const SECOND_VOID = square({ x: 2500, y: 1500 }, 600)
const STACK_HOLE = square({ x: 1700, y: 1200 }, 600).reverse()
const FIRST_PIECE: PlanRegion = {
  outline: square({ x: 0, y: 0 }, 1500),
  holes: [STACK_HOLE],
}
const SECOND_PIECE: PlanRegion = { outline: square({ x: 2500, y: 0 }, 1500), holes: [] }

function cutOf(plan: readonly PlanRegion[]): RoomCut {
  return { plan, clear: [], outer: [], ceiling: [] }
}

function roomCutInto(plan: readonly PlanRegion[], holes?: Point[][]): RoomSceneNode {
  return { ...rectangleRoom('room:r'), ...(holes !== undefined && { holes }), cut: cutOf(plan) }
}

describe('the rings that fill a room on the plan', () => {
  it('is the outline alone for a room no stack cuts and that has no void', () => {
    const room = rectangleRoom('room:r')

    expect(roomFillRings(room)).toEqual([room.polygon])
  })

  it('follows the outline with each interior void wound the other way for a room no stack cuts', () => {
    const room: RoomSceneNode = { ...rectangleRoom('room:r'), holes: [FIRST_VOID, SECOND_VOID] }

    expect(roomFillRings(room)).toEqual([
      room.polygon,
      [...FIRST_VOID].reverse(),
      [...SECOND_VOID].reverse(),
    ])
  })

  it('leaves the voids of the room as they were', () => {
    const room: RoomSceneNode = { ...rectangleRoom('room:r'), holes: [FIRST_VOID] }

    roomFillRings(room)

    expect(room.holes).toEqual([square({ x: 500, y: 500 }, 400)])
  })

  it('is the outline of the floor that is left, then the hole of the stack as given, for a room cut by a stack', () => {
    const room = roomCutInto([FIRST_PIECE])

    expect(roomFillRings(room)).toEqual([FIRST_PIECE.outline, STACK_HOLE])
  })

  it('traces each piece of a divided room in turn, each outline followed by its own holes', () => {
    const room = roomCutInto([FIRST_PIECE, SECOND_PIECE])

    expect(roomFillRings(room)).toEqual([FIRST_PIECE.outline, STACK_HOLE, SECOND_PIECE.outline])
  })

  it('takes the voids of a cut room from its pieces and not from the room, so none is traced twice', () => {
    const pieceWithVoidAndStack: PlanRegion = {
      outline: FIRST_PIECE.outline,
      holes: [FIRST_VOID, STACK_HOLE],
    }
    const room = roomCutInto([pieceWithVoidAndStack], [FIRST_VOID])

    expect(roomFillRings(room)).toEqual([FIRST_PIECE.outline, FIRST_VOID, STACK_HOLE])
  })

  it('is empty for a room that a stack covers whole', () => {
    expect(roomFillRings(roomCutInto([]))).toEqual([])
  })
})
