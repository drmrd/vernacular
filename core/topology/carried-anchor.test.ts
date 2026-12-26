import { describe, expect, it } from 'vitest'
import {
  closedWalls,
  loopFloor,
  recordOfLoopRoom,
  rectangleCorners,
} from '../commands/testing/room-record-fixtures'
import { rotatePoint, translatePoint } from '../geometry/point'
import { createWall } from '../model/factories'
import type { Point, RoomRecord, Wall } from '../model/types'
import { carriedAnchor } from './carried-anchor'

const BEFORE = loopFloor('g').walls
const SOUTH = 'g-south'
const EAST = 'g-east'
const NORTH = 'g-north'
const WEST = 'g-west'
const ALL = [SOUTH, EAST, NORTH, WEST]

/** Off the middle of the room, so that a turn and a shift of it cannot be mistaken. */
const ANCHOR: Point = { x: 1000, y: 700 }
const RECORD: RoomRecord = { ...recordOfLoopRoom(loopFloor('g')), anchor: ANCHOR }
const SHIFT: Point = { x: 500, y: 200 }
const OTHER_SHIFT: Point = { x: -300, y: 900 }
const PIVOT: Point = { x: 9000, y: -2000 }
const TURN = Math.PI / 6

type Motion = (wall: Wall) => Wall

function shiftedBy(delta: Point): Motion {
  return (wall) => ({
    ...wall,
    start: translatePoint(wall.start, delta),
    end: translatePoint(wall.end, delta),
  })
}

const shifted = shiftedBy(SHIFT)

function turnedAbout(pivot: Point): Motion {
  return (wall) => ({
    ...wall,
    start: rotatePoint(wall.start, pivot, TURN),
    end: rotatePoint(wall.end, pivot, TURN),
  })
}

/** Shifted as the others are, and then a quarter longer past its end. */
const shiftedAndLonger: Motion = (wall) => {
  const { start, end } = shifted(wall)
  const longerEnd = { x: end.x + (end.x - start.x) / 4, y: end.y + (end.y - start.y) / 4 }
  return { ...wall, start, end: longerEnd }
}

/** The walls of the room, with the named ones moved. */
function moved(ids: readonly string[], motion: Motion, walls: readonly Wall[] = BEFORE): Wall[] {
  return walls.map((wall) => (ids.includes(wall.id) ? motion(wall) : wall))
}

function facesOf(...ids: string[]): RoomRecord {
  return { ...RECORD, boundary: RECORD.boundary.filter((face) => ids.includes(face.wallId)) }
}

describe('carriedAnchor', () => {
  it.each([
    ['all four walls', ALL],
    ['three of the four walls', [SOUTH, EAST, NORTH]],
  ])('moves the anchor with a shift of %s', (_case, ids) => {
    const anchor = carriedAnchor(RECORD, BEFORE, moved(ids, shifted))

    expect(anchor?.x).toBeCloseTo(1500)
    expect(anchor?.y).toBeCloseTo(900)
  })

  it.each([
    ['a point away from them', PIVOT],
    ['a corner of the room, where two walls keep one end', { x: 0, y: 0 }],
  ])('turns the anchor with its walls about %s', (_case, pivot) => {
    const anchor = carriedAnchor(RECORD, BEFORE, moved(ALL, turnedAbout(pivot)))

    const expected = rotatePoint(ANCHOR, pivot, TURN)
    expect(anchor?.x).toBeCloseTo(expected.x)
    expect(anchor?.y).toBeCloseTo(expected.y)
  })

  it('moves the anchor of a record with two faces whose walls moved together', () => {
    const anchor = carriedAnchor(facesOf(SOUTH, EAST), BEFORE, moved([SOUTH, EAST], shifted))

    expect(anchor?.x).toBeCloseTo(1500)
    expect(anchor?.y).toBeCloseTo(900)
  })

  it.each<[string, readonly Wall[]]>([
    ['no wall moved', BEFORE],
    ['two of the four walls moved', moved([SOUTH, EAST], shifted)],
    [
      'two walls moved one way and two another',
      moved([NORTH, WEST], shiftedBy(OTHER_SHIFT), moved([SOUTH, EAST], shifted)),
    ],
    [
      'the third wall that moved also got longer',
      moved([NORTH], shiftedAndLonger, moved([SOUTH, EAST], shifted)),
    ],
    [
      'two walls moved, one stayed, and one is gone',
      moved([SOUTH, EAST], shifted).filter((wall) => wall.id !== NORTH),
    ],
  ])('leaves the anchor to the rebind when %s', (_case, after) => {
    expect(carriedAnchor(RECORD, BEFORE, after)).toBeUndefined()
  })

  it.each([
    ['inside the walls that stayed', 2000],
    ['halfway out of them', 3500],
  ])('leaves an anchor outside the moved walls, which stand %s', (_case, west) => {
    const corners = rectangleCorners({ x: west, y: 1000 }, { x: west + 1000, y: 2000 })
    const inner = closedWalls('inner', corners)
    const innerIds = inner.map((wall) => wall.id)
    const innerFaces = innerIds.map((wallId) => ({ wallId }))
    const record = { ...RECORD, boundary: [...facesOf(SOUTH, EAST).boundary, ...innerFaces] }
    const before = [...BEFORE, ...inner]

    const anchor = carriedAnchor(record, before, moved(innerIds, shifted, before))

    expect(anchor).toBeUndefined()
  })

  it('leaves an anchor in the notch of an L-shaped closet inside walls that stayed', () => {
    const closet = closedWalls('closet', [
      { x: 1000, y: 1000 },
      { x: 3000, y: 1000 },
      { x: 3000, y: 1500 },
      { x: 2000, y: 1500 },
      { x: 2000, y: 2000 },
      { x: 1000, y: 2000 },
    ])
    const closetIds = closet.map((wall) => wall.id)
    const boundary = [...RECORD.boundary, ...closetIds.map((wallId) => ({ wallId }))]
    const record = { ...RECORD, boundary, anchor: { x: 2500, y: 1750 } }
    const before = [...BEFORE, ...closet]

    const anchor = carriedAnchor(record, before, moved(closetIds, shifted, before))

    expect(anchor).toBeUndefined()
  })

  it('carries an anchor when the walls that stayed span the same box as the moved walls', () => {
    const copy = BEFORE.slice(0, 2).map((wall) => ({ ...wall, id: `copy-${wall.id}` }))
    const boundary = [...RECORD.boundary, ...copy.map((wall) => ({ wallId: wall.id }))]
    const before = [...BEFORE, ...copy]

    const anchor = carriedAnchor({ ...RECORD, boundary }, before, moved(ALL, shifted, before))

    expect(anchor?.x).toBeCloseTo(1500)
    expect(anchor?.y).toBeCloseTo(900)
  })

  it('carries an anchor past walls of the floor that are not in the boundary of the record', () => {
    const corners = rectangleCorners({ x: -1000, y: -1000 }, { x: 6000, y: 5000 })
    const before = [...BEFORE, ...closedWalls('around', corners)]

    const anchor = carriedAnchor(RECORD, before, moved(ALL, shifted, before))

    expect(anchor?.x).toBeCloseTo(1500)
    expect(anchor?.y).toBeCloseTo(900)
  })

  it('carries an anchor when a wall of the record that stayed sticks out of the moved walls', () => {
    const stub = createWall({ x: 4000, y: 1500 }, { x: 5000, y: 1500 }, { id: 'stub' })
    const boundary = [...RECORD.boundary, { wallId: stub.id }]
    const before = [...BEFORE, stub]

    const anchor = carriedAnchor({ ...RECORD, boundary }, before, moved(ALL, shifted, before))

    expect(anchor?.x).toBeCloseTo(1500)
    expect(anchor?.y).toBeCloseTo(900)
  })

  it('does not carry a record with a single face, since one wall is not a room', () => {
    expect(carriedAnchor(facesOf(SOUTH), BEFORE, moved([SOUTH], shifted))).toBeUndefined()
  })

  it('has no anchor to carry for a record without one', () => {
    const unanchored: RoomRecord = { id: RECORD.id, floorId: 'g', boundary: RECORD.boundary }

    expect(carriedAnchor(unanchored, BEFORE, moved(ALL, shifted))).toBeUndefined()
  })
})
