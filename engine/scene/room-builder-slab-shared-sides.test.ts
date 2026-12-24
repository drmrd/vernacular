import { describe, expect, it } from 'vitest'

import type { PlanEdge, RoomSceneNode } from '../../core'
import { WIDE_ROOM, WALL_THICKNESS_MM, stackAt } from '../../core/scene/room-cut-test-support'
import { deep } from './room-slab-band-test-support'
import {
  PARTITION_X,
  SQUARE_MM,
  eastStretch,
  sidesAlong,
  squareRoom,
  upperPair,
  type PlanLine,
} from './room-slab-joint-test-support'

// Where another room lies just beyond a side of a slab over a story below, the slab has no side
// face: nothing there can be seen from outside, and its edges would draw on the ceiling below.

const HALF_WALL_MM = WALL_THICKNESS_MM / 2
const NEAR = 0 - HALF_WALL_MM
const FAR_X = WIDE_ROOM.width + HALF_WALL_MM
const FAR_Y = WIDE_ROOM.depth + HALF_WALL_MM
const SHARED_LINE: PlanLine = { axis: 'x', at: PARTITION_X }
const EAST_LINE: PlanLine = { axis: 'x', at: SQUARE_MM }
const NO_SIDES = { band: [], floor: [] }
// The stretch that a neighbor shares in the middle of the east side of the square room.
const SHARED_FROM = 500
const SHARED_TO = 2000
const BAND_AT_BOTH_ENDS = {
  band: [
    [0, SHARED_FROM],
    [SHARED_TO, SQUARE_MM],
  ],
  floor: [],
}

const sharing = (...sharedSides: PlanEdge[]): RoomSceneNode => ({ ...squareRoom(), sharedSides })

const pair = upperPair()

describe('the slab of one of two rooms over a story below, side by side', () => {
  it.each([
    ['west', pair.west],
    ['east', pair.east],
  ])('has no side face along the shared line, in the %s room', (_name, room) => {
    expect(sidesAlong(room, SHARED_LINE)).toEqual(NO_SIDES)
  })

  it.each([
    { name: 'west', room: pair.west, span: [NEAR, PARTITION_X], outerX: NEAR },
    { name: 'east', room: pair.east, span: [PARTITION_X, FAR_X], outerX: FAR_X },
  ])('keeps the band on its outside sides, in the $name room', ({ room, span, outerX }) => {
    const acrossTheRoom = { band: [span], floor: [] }

    expect(sidesAlong(room, { axis: 'x', at: outerX })).toEqual({
      band: [[NEAR, FAR_Y]],
      floor: [],
    })
    expect(sidesAlong(room, { axis: 'y', at: NEAR })).toEqual(acrossTheRoom)
    expect(sidesAlong(room, { axis: 'y', at: FAR_Y })).toEqual(acrossTheRoom)
  })
})

describe('the slab over a story below with a shared stretch in the middle of a side', () => {
  it.each([
    ['that runs with the slab outline', [eastStretch(SHARED_FROM, SHARED_TO)]],
    ['that runs against the slab outline', [eastStretch(SHARED_TO, SHARED_FROM)]],
    [
      'given as two stretches in line',
      [eastStretch(SHARED_FROM, 1200), eastStretch(1200, SHARED_TO)],
    ],
  ])('keeps the band on both ends of the side only, for a stretch %s', (_name, stretches) => {
    expect(sidesAlong(deep(sharing(...stretches)), EAST_LINE)).toEqual(BAND_AT_BOTH_ENDS)
  })
})

describe('the slabs of two rooms over a story below with a chimney across the shared line', () => {
  const STACK = { x: PARTITION_X, y: 2000 }
  const NOTCH = { south: 1695, north: 2305, back: { west: 2695, east: 3305 } }
  const cut = upperPair([stackAt(STACK)])
  const rooms = [
    { name: 'west', room: cut.west, back: NOTCH.back.west, across: [NOTCH.back.west, PARTITION_X] },
    { name: 'east', room: cut.east, back: NOTCH.back.east, across: [PARTITION_X, NOTCH.back.east] },
  ]

  it.each(rooms)('have no side face along the shared line, in the $name room', ({ room }) => {
    expect(room.cut).toBeDefined()
    expect(sidesAlong(room, SHARED_LINE)).toEqual(NO_SIDES)
  })

  it.each(rooms)('keep the walls of the notch, in the $name room', ({ room, back, across }) => {
    const sideOfTheNotch = { band: [], floor: [across] }

    expect(sidesAlong(room, { axis: 'x', at: back })).toEqual({
      band: [],
      floor: [[NOTCH.south, NOTCH.north]],
    })
    expect(sidesAlong(room, { axis: 'y', at: NOTCH.south })).toEqual(sideOfTheNotch)
    expect(sidesAlong(room, { axis: 'y', at: NOTCH.north })).toEqual(sideOfTheNotch)
  })
})

describe('the lowest floor slab with a shared stretch in the middle of a side', () => {
  it('keeps the side face along the whole side, with the finished floor', () => {
    const room = sharing(eastStretch(SHARED_FROM, SHARED_TO))

    expect(sidesAlong(room, EAST_LINE)).toEqual({ band: [], floor: [[0, SQUARE_MM]] })
  })
})
