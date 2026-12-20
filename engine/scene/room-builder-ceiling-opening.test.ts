import { describe, expect, it } from 'vitest'
import type { Point, RoomSceneNode } from '../../core'
import {
  STACK_SIZE_MM,
  WIDE_ROOM,
  WIDE_ROOM_CENTER,
  stackAt,
  stackEndingAt,
} from '../../core/scene/room-cut-test-support'
import {
  ceilingTriangles,
  isCapped,
  roomWith,
  roomWithCeiling,
  slabTopTriangles,
  trianglesArea,
} from './room-cut-test-support'

const AREA_TOLERANCE_MM2 = 1
const CORNER_INSET_MM = 50
const JUST_OUTSIDE_MM = 50
const CLEAR_AREA_MM2 = 5886 * 3886
const STACK_AREA_MM2 = STACK_SIZE_MM * STACK_SIZE_MM
const TALLER_CEILING_MM = 3600
const SHORTER_CEILING_MM = 3000
const TALL_STACK_ABOVE_CEILING_MM = 914
const SHORT_STACK_BELOW_CEILING_MM = -914
const AS_HIGH_AS_CEILING_MM = 0
const WEST_STACK: Point = { x: 2000, y: 2000 }
const EAST_STACK: Point = { x: 4000, y: 2000 }

/** The footprint center and the four points `CORNER_INSET_MM` in from its corners. */
function insideStack(center: Point): Point[] {
  const inset = STACK_SIZE_MM / 2 - CORNER_INSET_MM
  return [
    center,
    { x: center.x - inset, y: center.y - inset },
    { x: center.x + inset, y: center.y - inset },
    { x: center.x - inset, y: center.y + inset },
    { x: center.x + inset, y: center.y + inset },
  ]
}

function justEastOf(center: Point): Point {
  return { x: center.x + STACK_SIZE_MM / 2 + JUST_OUTSIDE_MM, y: center.y }
}

function expectCeilingOver(room: RoomSceneNode, points: readonly Point[]): void {
  const triangles = ceilingTriangles(room)
  for (const point of points)
    expect(isCapped(triangles, point), `${point.x}, ${point.y}`).toBe(true)
}

function expectCeilingOpenAt(room: RoomSceneNode, points: readonly Point[]): void {
  const triangles = ceilingTriangles(room)
  for (const point of points)
    expect(isCapped(triangles, point), `${point.x}, ${point.y}`).toBe(false)
}

function expectCeilingArea(room: RoomSceneNode, area: number): void {
  expect(Math.abs(trianglesArea(ceilingTriangles(room)) - area)).toBeLessThan(AREA_TOLERANCE_MM2)
}

function expectSlabOpenAt(room: RoomSceneNode, points: readonly Point[]): void {
  const triangles = slabTopTriangles(room)
  for (const point of points)
    expect(isCapped(triangles, point), `${point.x}, ${point.y}`).toBe(false)
}

describe('buildRoomShell ceiling of a room whose ceiling is above the top of a stack', () => {
  const room = roomWithCeiling(WIDE_ROOM, [stackAt(WIDE_ROOM_CENTER)], TALLER_CEILING_MM)

  it('covers the room whole, under the stack too', () => {
    expect(room.cut).toBeDefined()
    expect(room.ceilingHeight).toBe(TALLER_CEILING_MM)
    expectCeilingOver(room, [...insideStack(WIDE_ROOM_CENTER), justEastOf(WIDE_ROOM_CENTER)])
    expectCeilingArea(room, CLEAR_AREA_MM2)
  })

  it('leaves the floor slab open under the stack', () => {
    expectSlabOpenAt(room, insideStack(WIDE_ROOM_CENTER))
  })
})

describe('buildRoomShell ceiling of a room whose ceiling is below the top of a stack', () => {
  const room = roomWithCeiling(WIDE_ROOM, [stackAt(WIDE_ROOM_CENTER)], SHORTER_CEILING_MM)

  it('opens where the stack goes through it and covers the rest', () => {
    expect(room.ceilingHeight).toBe(SHORTER_CEILING_MM)
    expectCeilingOpenAt(room, insideStack(WIDE_ROOM_CENTER))
    expectCeilingOver(room, [justEastOf(WIDE_ROOM_CENTER)])
    expectCeilingArea(room, CLEAR_AREA_MM2 - STACK_AREA_MM2)
  })
})

describe('buildRoomShell ceiling of a room whose ceiling is as high as the top of a stack', () => {
  const room = roomWith(WIDE_ROOM, [
    stackEndingAt('stack', WIDE_ROOM_CENTER, AS_HIGH_AS_CEILING_MM),
  ])

  it('covers the room whole and leaves the floor slab open under the stack', () => {
    expect(room.cut).toBeDefined()
    expectCeilingOver(room, insideStack(WIDE_ROOM_CENTER))
    expectCeilingArea(room, CLEAR_AREA_MM2)
    expectSlabOpenAt(room, insideStack(WIDE_ROOM_CENTER))
  })
})

describe('buildRoomShell ceiling of a room with a tall stack and a short one', () => {
  const room = roomWith(WIDE_ROOM, [
    stackEndingAt('tall', WEST_STACK, TALL_STACK_ABOVE_CEILING_MM),
    stackEndingAt('short', EAST_STACK, SHORT_STACK_BELOW_CEILING_MM),
  ])

  it('opens only under the tall stack', () => {
    expectCeilingOpenAt(room, insideStack(WEST_STACK))
    expectCeilingOver(room, insideStack(EAST_STACK))
    expectCeilingArea(room, CLEAR_AREA_MM2 - STACK_AREA_MM2)
  })

  it('leaves the floor slab open under both', () => {
    expectSlabOpenAt(room, [...insideStack(WEST_STACK), ...insideStack(EAST_STACK)])
  })
})
