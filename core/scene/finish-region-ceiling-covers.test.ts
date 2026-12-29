import { describe, expect, it } from 'vitest'
import { ceilingCovers, finishRegionRef, wallFaceCovers } from '../index'
import type {
  CeilingPoint,
  FinishRegion,
  FinishRegionPart,
  WallFaceId,
} from '../model/finish-regions'
import {
  L_WALLS,
  border,
  ceiling,
  ceilingPieces,
  expectFilled,
  less,
  loopWalls,
  pointOn,
  rect,
  roomInput,
  shapeOf,
  together,
} from './finish-region-ceiling-covers-test-support'
import {
  LEFT,
  RIGHT,
  alongSpans,
  atCenter,
  atEnd,
  atStart,
  bandPart,
  houseInput,
  side,
} from './finish-region-covers-test-support'
import { finishRegionCeiling } from './finish-region-ceiling-covers'
import { HOUSE_WALLS } from './outdoor-faces-test-support'
import { turned } from './scope-faces-test-support'

/** The inside of the house of one room: 5900 by 3900. */
const INSIDE = rect([50, 5950], [50, 3950])

const SOUTH = side('south', 'left')
const EAST = side('east', 'left')
const NORTH = side('north', 'left')

describe('ceilingCovers of a border', () => {
  it.each([
    ['drawn the same way', HOUSE_WALLS],
    ['with a wall drawn the other way', turned(HOUSE_WALLS, 'south')],
  ])('covers the room less a rectangle 900 smaller each way, walls %s', (_, walls) => {
    const pieces = ceilingPieces(roomInput([ceiling(border())], walls))

    expectFilled(pieces, less(INSIDE, rect([500, 5500], [500, 3500])))
  })

  it('ends square beside a wall that it leaves out, with nothing along that wall', () => {
    const run = { kind: 'all' as const, except: [SOUTH] }

    const pieces = ceilingPieces(roomInput([ceiling(border(450, run))]))

    expectFilled(
      pieces,
      together(
        rect([50, 500], [50, 3950]),
        rect([5500, 5950], [50, 3950]),
        rect([500, 5500], [3500, 3950]),
      ),
    )
  })

  it('runs as long as the span of a wall and as deep as the border', () => {
    const run = alongSpans({ ...SOUTH, from: atCenter(-600), to: atCenter(600) })

    const pieces = ceilingPieces(roomInput([ceiling(border(450, run))]))

    expectFilled(pieces, rect([2400, 3600], [50, 500]))
  })

  it('ends square at a corner that the span of the next wall does not reach', () => {
    const run = alongSpans(SOUTH, { ...EAST, from: atCenter(0) })

    const pieces = ceilingPieces(roomInput([ceiling(border(450, run))]))

    expectFilled(pieces, together(rect([50, 5950], [50, 500]), rect([5500, 5950], [2000, 3950])))
  })
})

const SOUTH_MIDDLE = pointOn(SOUTH, atCenter(0))
const NORTH_MIDDLE = pointOn(NORTH, atCenter(0))

describe('finishRegionCeiling', () => {
  const stripAlongTheSouthWall = ceiling(border(450, alongSpans(SOUTH)))
  const westHalf = {
    ...ceiling({ kind: 'ceiling-side', lines: [{ from: SOUTH_MIDDLE, to: NORTH_MIDDLE }] }),
    id: 'medallion',
  }

  it.each([
    ['cornice', rect([50, 5950], [50, 500])],
    ['medallion', rect([50, 3000], [50, 3950])],
  ])('gives only the pieces of the region %s of two on one ceiling', (regionId, shape) => {
    const input = roomInput([stripAlongTheSouthWall, westHalf])

    expectFilled(finishRegionCeiling(input, regionId), shape)
  })
})

describe('ceilingCovers of a side of a line', () => {
  it.each([
    ['from south to north', { from: SOUTH_MIDDLE, to: NORTH_MIDDLE }, rect([50, 3000], [50, 3950])],
    [
      'from north to south',
      { from: NORTH_MIDDLE, to: SOUTH_MIDDLE },
      rect([3000, 5950], [50, 3950]),
    ],
  ])('covers the half of the room left of a line %s', (_, line, half) => {
    const part: FinishRegionPart = { kind: 'ceiling-side', lines: [line] }

    expectFilled(ceilingPieces(roomInput([ceiling(part)])), half)
  })

  it('covers a stripe across the room, left of both of two lines', () => {
    const west = {
      from: pointOn(NORTH, atCenter(1000)),
      to: pointOn(SOUTH, atCenter(-1000)),
    }
    const east = {
      from: pointOn(SOUTH, atCenter(1000)),
      to: pointOn(NORTH, atCenter(-1000)),
    }
    const part: FinishRegionPart = { kind: 'ceiling-side', lines: [west, east] }

    expectFilled(ceilingPieces(roomInput([ceiling(part)])), rect([2000, 4000], [50, 3950]))
  })

  it.each([
    ['both ends at the middle of a wall', { from: SOUTH_MIDDLE, to: SOUTH_MIDDLE }],
    [
      'one corner named from each of its two walls',
      { from: pointOn(SOUTH, atEnd(0)), to: pointOn(EAST, atStart(0)) },
    ],
  ])('has no piece for a line with %s', (_, line) => {
    const region = ceiling(border(450, alongSpans(SOUTH)), { kind: 'ceiling-side', lines: [line] })

    const pieces = ceilingPieces(roomInput([region]))

    expectFilled(pieces, rect([50, 5950], [50, 500]))
  })
})

/** The corners 600 in from a wall and 600 from its ends, the one at the start of the wall first. */
function insetEnds(face: WallFaceId): CeilingPoint[] {
  return [pointOn(face, atStart(600), 600), pointOn(face, atEnd(600), 600)]
}

/**
 * A panel 600 in from the walls, with its corners in the order around it: the two beside the
 * south wall from west to east, and then the two beside the north wall from east to west.
 */
function panel(besideSouth: readonly CeilingPoint[]): FinishRegionPart {
  return { kind: 'ceiling-outline', corners: [...besideSouth, ...insetEnds(NORTH)] }
}

/** The house of one room with its east wall 500 mm further out. */
const WIDER = loopWalls({
  south: { x: 0, y: 0 },
  east: { x: 6500, y: 0 },
  north: { x: 6500, y: 4000 },
  west: { x: 0, y: 4000 },
})

describe('ceilingCovers of an outline', () => {
  it.each([
    ['as it is', { walls: HOUSE_WALLS, besideSouth: insetEnds(SOUTH) }, 5350],
    [
      'with a wall drawn the other way',
      {
        walls: turned(HOUSE_WALLS, 'south'),
        // The turned wall starts in the east, so the corner at its end is the western one.
        besideSouth: insetEnds(side('south', 'right')).reverse(),
      },
      5350,
    ],
    ['after a wall moves out by 500', { walls: WIDER, besideSouth: insetEnds(SOUTH) }, 5850],
  ])('covers a rectangle 600 in from the corners of the room %s', (_, row, east) => {
    const pieces = ceilingPieces(roomInput([ceiling(panel(row.besideSouth))], row.walls))

    expectFilled(pieces, rect([650, east], [650, 3350]))
  })

  it('follows a corner past the end of its wall, 600 in from all six walls of an L', () => {
    const faces = (id: string) => side(id, 'left')
    const corners = [
      pointOn(faces('south'), atStart(600), 600),
      pointOn(faces('south'), atEnd(600), 600),
      pointOn(faces('step'), atStart(600), 600),
      pointOn(faces('step'), atEnd(-600), 600),
      pointOn(faces('north'), atStart(600), 600),
      pointOn(faces('north'), atEnd(600), 600),
    ]
    const part: FinishRegionPart = { kind: 'ceiling-outline', corners }

    const pieces = ceilingPieces(roomInput([ceiling(part)], L_WALLS))

    const inset = shapeOf([
      { x: 650, y: 650 },
      { x: 5350, y: 650 },
      { x: 5350, y: 1350 },
      { x: 2350, y: 1350 },
      { x: 2350, y: 3350 },
      { x: 650, y: 3350 },
    ])
    expectFilled(pieces, inset)
  })

  it('cuts an outline on the walls, with corners past their ends, to the room', () => {
    const corners = [SOUTH, NORTH].flatMap((face) => [
      pointOn(face, atStart(-500)),
      pointOn(face, atEnd(-500)),
    ])
    const part: FinishRegionPart = { kind: 'ceiling-outline', corners }

    expectFilled(ceilingPieces(roomInput([ceiling(part)])), INSIDE)
  })
})

const surfacesOf = (faces: readonly { covers: readonly { surface: unknown }[] }[]) =>
  faces.flatMap(({ covers }) => covers.map(({ surface }) => surface))

const named = (id: string): FinishRegion => ({ ...ceiling(border()), id })

describe('ceilingCovers', () => {
  it('gives the wall and the ceiling of a region with a part on each the same surface', () => {
    const run = alongSpans(SOUTH)
    const region = ceiling(bandPart({ run }), border(450, run))
    const input = roomInput([region])

    expect(surfacesOf(wallFaceCovers(input))).toEqual([finishRegionRef(region)])
    expect(surfacesOf(ceilingCovers(input))).toEqual([finishRegionRef(region)])
  })

  it('lists the region that is later in the file first', () => {
    const [lower, upper] = [named('lower'), named('upper')]

    const rooms = ceilingCovers(roomInput([lower, upper]))

    expect(surfacesOf(rooms)).toEqual([finishRegionRef(upper), finishRegionRef(lower)])
  })

  it('gives no cover for a region with no finish', () => {
    const input = { ...roomInput([ceiling(border())]), paint: {} }

    expect(ceilingPieces(input)).toEqual([])
  })

  it('names the room of the plan geometry that each cover is in', () => {
    const regions = [
      { id: 'left-cornice', scope: LEFT, parts: [border()] },
      { id: 'right-cornice', scope: RIGHT, parts: [border()] },
    ]
    const input = houseInput({ regions })

    const covered = ceilingCovers(input).filter(({ covers }) => covers.length > 0)

    const recordOfRoom = new Map(input.geometry.rooms.map((room) => [room.id, room.recordId]))
    expect(
      covered.map(({ roomId, covers }) => [recordOfRoom.get(roomId), surfacesOf([{ covers }])]),
    ).toEqual(
      expect.arrayContaining([
        ['left-room', [finishRegionRef(regions[0]!)]],
        ['right-room', [finishRegionRef(regions[1]!)]],
      ]),
    )
    expect(covered).toHaveLength(2)
  })
})
