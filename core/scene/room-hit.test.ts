import { describe, expect, it } from 'vitest'
import type { Point } from '../model/types'
import { ROOM_HIT_PRIORITY, roomHit } from './room-hit'
import type { RoomSceneNode } from './scene-graph'
import { around, sceneNode } from './scene-node-test-support'

const TOLERANCE = 50
const HUGE_TOLERANCE = 5000

/**
 * An L-shaped room: a 4000 by 2000 arm along the top (y 0 to 2000) and a 2000 by 2000 arm down the
 * left (x 0 to 2000, y 2000 to 4000). The notch to the lower right is not part of the room, though
 * the box around the room, x 0 to 4000 and y 0 to 4000, reaches over it. The clear polygon sits
 * 100 mm inside the polygon, so a hit on the polygon is not a hit on the clear area.
 */
const lRoom = sceneNode<RoomSceneNode>({
  id: 'room:l',
  kind: 'room',
  floorId: 'g',
  polygon: [
    { x: 0, y: 0 },
    { x: 4000, y: 0 },
    { x: 4000, y: 2000 },
    { x: 2000, y: 2000 },
    { x: 2000, y: 4000 },
    { x: 0, y: 4000 },
  ],
  clearPolygon: [
    { x: 100, y: 100 },
    { x: 3900, y: 100 },
    { x: 3900, y: 1900 },
    { x: 1900, y: 1900 },
    { x: 1900, y: 3900 },
    { x: 100, y: 3900 },
  ],
  area: 12_000_000,
})

/** A room 6000 by 4000 with a void 2000 by 2000 in the middle, x 2000 to 4000 and y 1000 to 3000. */
const holedRoom = sceneNode<RoomSceneNode>({
  id: 'room:holed',
  kind: 'room',
  floorId: 'g',
  polygon: [
    { x: 0, y: 0 },
    { x: 6000, y: 0 },
    { x: 6000, y: 4000 },
    { x: 0, y: 4000 },
  ],
  clearPolygon: [
    { x: 100, y: 100 },
    { x: 5900, y: 100 },
    { x: 5900, y: 3900 },
    { x: 100, y: 3900 },
  ],
  area: 20_000_000,
  holes: [
    [
      { x: 2000, y: 1000 },
      { x: 4000, y: 1000 },
      { x: 4000, y: 3000 },
      { x: 2000, y: 3000 },
    ],
  ],
})

const HOLE_MIDDLE: Point = { x: 3000, y: 2000 }
const INSIDE_THE_NOTCH_BOX: Point = { x: 3000, y: 3000 }

describe('roomHit', () => {
  it('bounds an L-shaped room with the full box around its polygon', () => {
    expect(roomHit.bounds(lRoom)).toEqual({
      min: { x: 0, y: 0 },
      max: { x: 4000, y: 4000 },
    })
  })

  it('hits at distance 0 inside either arm of the polygon', () => {
    expect(roomHit.hitTest(lRoom, { x: 3000, y: 1000 }, TOLERANCE)).toBe(0)
    expect(roomHit.hitTest(lRoom, { x: 1000, y: 3000 }, TOLERANCE)).toBe(0)
  })

  it('hits at distance 0 in the margin between the polygon and the clear polygon', () => {
    expect(roomHit.hitTest(lRoom, { x: 50, y: 50 }, TOLERANCE)).toBe(0)
  })

  it('misses just outside the polygon, however large the tolerance', () => {
    expect(roomHit.hitTest(lRoom, { x: -30, y: 1000 }, HUGE_TOLERANCE)).toBeNull()
    expect(roomHit.hitTest(lRoom, { x: 1000, y: 4030 }, HUGE_TOLERANCE)).toBeNull()
    expect(roomHit.hitTest(lRoom, { x: 4030, y: 1000 }, TOLERANCE)).toBeNull()
  })

  it('misses in the corner of the bounding box that lies outside an L-shaped room', () => {
    expect(roomHit.hitTest(lRoom, INSIDE_THE_NOTCH_BOX, TOLERANCE)).toBeNull()
    expect(roomHit.hitTest(lRoom, INSIDE_THE_NOTCH_BOX, HUGE_TOLERANCE)).toBeNull()
  })

  it('misses a point in a hole, however large the tolerance', () => {
    expect(roomHit.hitTest(holedRoom, HOLE_MIDDLE, TOLERANCE)).toBeNull()
    expect(roomHit.hitTest(holedRoom, { x: 2030, y: 2000 }, HUGE_TOLERANCE)).toBeNull()
  })

  it('hits at distance 0 between the hole and the outer edge', () => {
    expect(roomHit.hitTest(holedRoom, { x: 1000, y: 2000 }, TOLERANCE)).toBe(0)
    expect(roomHit.hitTest(holedRoom, { x: 3000, y: 500 }, TOLERANCE)).toBe(0)
  })

  it('crosses a rectangle that shares area with the polygon', () => {
    expect(roomHit.crossesRect(lRoom, around({ x: 4000, y: 0 }, 40))).toBe(true)
    expect(roomHit.crossesRect(lRoom, around({ x: 2000, y: 2000 }, 100))).toBe(true)
  })

  it('crosses a rectangle that lies inside the room', () => {
    expect(roomHit.crossesRect(lRoom, around({ x: 500, y: 3500 }, 100))).toBe(true)
  })

  it('crosses a rectangle that lies inside a room with a hole, away from the hole', () => {
    expect(roomHit.crossesRect(holedRoom, around({ x: 1000, y: 2000 }, 100))).toBe(true)
  })

  it('crosses a rectangle that surrounds the room', () => {
    expect(roomHit.crossesRect(lRoom, around({ x: 2000, y: 2000 }, 5000))).toBe(true)
  })

  it('does not cross a rectangle apart from the room', () => {
    expect(roomHit.crossesRect(lRoom, around({ x: 8000, y: 8000 }, 100))).toBe(false)
  })

  it('does not cross a rectangle that overlaps only the bounding box of an L-shaped room', () => {
    expect(roomHit.crossesRect(lRoom, around(INSIDE_THE_NOTCH_BOX, 100))).toBe(false)
  })

  it('does not cross a rectangle that lies wholly inside a hole of the room', () => {
    expect(roomHit.crossesRect(holedRoom, around(HOLE_MIDDLE, 100))).toBe(false)
  })

  it('crosses a rectangle that reaches over the edge of a hole', () => {
    expect(roomHit.crossesRect(holedRoom, around({ x: 2000, y: 2000 }, 100))).toBe(true)
  })

  it('crosses a rectangle that surrounds a hole', () => {
    expect(roomHit.crossesRect(holedRoom, around(HOLE_MIDDLE, 1500))).toBe(true)
  })

  it('has the room hit priority', () => {
    expect(roomHit.hitPriority).toBe(ROOM_HIT_PRIORITY)
  })
})
