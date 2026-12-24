import { describe, expect, it } from 'vitest'

import { WIDE_ROOM, WALL_THICKNESS_MM } from '../../core/scene/room-cut-test-support'
import { SIDE_FACE_INSET_MM } from './room-side-face-test-support'
import { DEEP_SLAB_MM, deep } from './room-slab-band-test-support'
import {
  PARTITION_X,
  SQUARE_MM,
  isAtHeight,
  linesAlong,
  overlayLinesOf,
  squareRoom,
  upperPair,
  type PlanLine,
} from './room-slab-joint-test-support'

// The base cap of a slab lies in the plane of the ceiling below, or under the lowest floor. The
// edge overlay draws no line for it, so none crosses the ceiling below where two rooms meet.

const LOWEST_SLAB_MM = 250
const AT_THE_FOOT_MM = 1
const HALF_WALL_MM = WALL_THICKNESS_MM / 2

/** Each side of the square room: on the boundary, where the caps end, and inset, where its face is. */
const SIDES: readonly (readonly [PlanLine, PlanLine])[] = [
  [
    { axis: 'y', at: 0 },
    { axis: 'y', at: SIDE_FACE_INSET_MM },
  ],
  [
    { axis: 'x', at: SQUARE_MM },
    { axis: 'x', at: SQUARE_MM - SIDE_FACE_INSET_MM },
  ],
  [
    { axis: 'y', at: SQUARE_MM },
    { axis: 'y', at: SQUARE_MM - SIDE_FACE_INSET_MM },
  ],
  [
    { axis: 'x', at: 0 },
    { axis: 'x', at: SIDE_FACE_INSET_MM },
  ],
]

describe.each([
  ['a slab over a story below', deep(squareRoom()), DEEP_SLAB_MM],
  ['the lowest slab', squareRoom(), LOWEST_SLAB_MM],
])('the edge overlay on %s', (_name, room, depth) => {
  it('draws no line for the base cap', () => {
    const atTheBaseCap = overlayLinesOf(room).filter((drawn) =>
      isAtHeight(drawn, SIDE_FACE_INSET_MM - depth),
    )

    expect(atTheBaseCap).toEqual([])
  })

  it('draws the outline of the top cap', () => {
    for (const [boundary] of SIDES) {
      expect(linesAlong(room, boundary, 0), `${boundary.axis} = ${boundary.at}`).toEqual([
        [0, SQUARE_MM],
      ])
    }
  })

  it('draws the foot of each side', () => {
    for (const [, inset] of SIDES) {
      expect(linesAlong(room, inset, -depth), `${inset.axis} = ${inset.at}`).toEqual([
        [0, SQUARE_MM],
      ])
    }
  })
})

describe('the edge overlay on two rooms over a story below that share a side', () => {
  const { west, east } = upperPair()

  it('draws no line at the foot of the shared line', () => {
    const atTheFoot = [west, east]
      .flatMap(overlayLinesOf)
      .filter(
        (drawn) =>
          drawn.every((end) => Math.abs(end.x - PARTITION_X) < AT_THE_FOOT_MM) &&
          isAtHeight(drawn, -DEEP_SLAB_MM, AT_THE_FOOT_MM),
      )

    expect(atTheFoot).toEqual([])
  })

  it.each([
    ['west', west],
    ['east', east],
  ])('draws the top cap along the shared line, in the %s room', (_name, room) => {
    expect(linesAlong(room, { axis: 'x', at: PARTITION_X }, 0)).toEqual([
      [0 - HALF_WALL_MM, WIDE_ROOM.depth + HALF_WALL_MM],
    ])
  })
})
