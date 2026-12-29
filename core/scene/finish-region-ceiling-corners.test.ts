// Borders in rooms whose corners, rings, bays, and closets the strips of a ceiling band must follow.

import { describe, expect, it } from 'vitest'
import { houseFloor, houseProject, southBay } from '../bay/bay-house-test-support'
import { colorFromHex } from '../color/color'
import { regionKey } from '../commands/testing/finish-region-fixture'
import { insetPolygon } from '../geometry/polygon'
import { solidTreatment } from '../model/paint'
import type { Point } from '../model/types'
import {
  border,
  ceiling,
  ceilingPieces,
  expectFilled,
  less,
  loopWalls,
  meetOn,
  rect,
  recordOf,
  roomInput,
  shapeOf,
  strays,
  together,
} from './finish-region-ceiling-covers-test-support'
import { alongSpans, inputOf, side } from './finish-region-covers-test-support'
import { holds, illFormed, type Piece } from './finish-region-pieces-test-support'
import { HOUSE_WALLS, ringWalls, wall } from './outdoor-faces-test-support'

const corners = (...places: readonly (readonly [number, number])[]): Point[] =>
  places.map(([x, y]) => ({ x, y }))

/** The corners of a room where the two strips do not meet on the line to the border inside. */
function unmet(pieces: readonly Piece[], room: readonly Point[], inner: readonly Point[]) {
  return room.filter((corner, index) => !meetOn(pieces, corner, inner[index]!))
}

function expectBorder(
  pieces: readonly Piece[],
  room: readonly Point[],
  inner: readonly Point[],
): void {
  expect(illFormed(pieces)).toEqual([])
  expectFilled(pieces, less(shapeOf(room), shapeOf(inner)))
  expect(unmet(pieces, room, inner)).toEqual([])
}

describe('ceilingCovers of a border in a room with other than four right corners', () => {
  it('is 450 deep around both kinds of corner of an L', () => {
    const walls = loopWalls({
      south: { x: 0, y: 0 },
      east: { x: 6000, y: 0 },
      step: { x: 6000, y: 2000 },
      rise: { x: 3000, y: 2000 },
      north: { x: 3000, y: 4000 },
      west: { x: 0, y: 4000 },
    })

    const pieces = ceilingPieces(roomInput([ceiling(border())], walls))

    expectBorder(
      pieces,
      corners([50, 50], [5950, 50], [5950, 1950], [2950, 1950], [2950, 3950], [50, 3950]),
      corners([500, 500], [5500, 500], [5500, 1500], [2500, 1500], [2500, 3500], [500, 3500]),
    )
  })

  it('halves corners of 60 and 120 degrees', () => {
    const rise = 2000 * Math.sqrt(3)
    const centers = corners([0, 0], [6000, 0], [8000, rise], [2000, rise])
    const [south, east, north, west] = centers as [Point, Point, Point, Point]
    const walls = loopWalls({ south, east, north, west })

    const pieces = ceilingPieces(roomInput([ceiling(border())], walls))

    expectBorder(
      pieces,
      insetPolygon(centers, [50, 50, 50, 50]),
      insetPolygon(centers, [500, 500, 500, 500]),
    )
  })
})

/** The ring stands in the room with its faces at 1950 to 4050 east and 1450 to 2550 north. */
const RING = ringWalls('ring', { x: 2000, y: 1500 }, { x: 4000, y: 2500 })
const WITH_RING = [...HOUSE_WALLS, ...RING]
const RING_OUTSIDE = rect([1950, 4050], [1450, 2550])
const RING_INSIDE = rect([2000, 4000], [1500, 2500])

/** True away from the thickness of the walls of the ring, which hides the ceiling above it. */
const isSeen = (point: Point) => !RING_OUTSIDE.has(point) || RING_INSIDE.has(point)

describe('ceilingCovers of a room with a ring of walls inside it', () => {
  it('cuts a deep strip of an outer wall around the ring, with nothing inside it', () => {
    const run = alongSpans(side('south', 'left'))
    const input = roomInput([ceiling(border(1800, run))], WITH_RING, HOUSE_WALLS)

    const pieces = ceilingPieces(input)

    const strip = less(rect([50, 5950], [50, 1850]), RING_OUTSIDE)
    expect(illFormed(pieces)).toEqual([])
    expect(strays(pieces, strip, isSeen)).toEqual([])
    const places = [holds(pieces, 3000, 1400), holds(pieces, 1700, 1700), holds(pieces, 3000, 1600)]
    expect(places).toEqual([true, true, false])
  })

  it('runs a border around the ring too', () => {
    const pieces = ceilingPieces(roomInput([ceiling(border())], WITH_RING, HOUSE_WALLS))

    const outer = less(rect([50, 5950], [50, 3950]), rect([500, 5500], [500, 3500]))
    const around = less(rect([1500, 4500], [1000, 3000]), RING_OUTSIDE)
    expect(strays(pieces, together(outer, around), isSeen)).toEqual([])
    expect(
      unmet(
        pieces,
        corners([1950, 1450], [4050, 1450], [4050, 2550], [1950, 2550]),
        corners([1500, 1000], [4500, 1000], [4500, 3000], [1500, 3000]),
      ),
    ).toEqual([])
  })
})

/** A U with a slot between two arms 400 wide, whose walls toward it stand 200 mm apart. */
const U_WALLS = loopWalls({
  south: { x: -600, y: 0 },
  east: { x: 1200, y: 0 },
  eastArmEnd: { x: 1200, y: 4000 },
  eastArmInner: { x: 700, y: 4000 },
  slotEnd: { x: 700, y: 1000 },
  westArmInner: { x: 500, y: 1000 },
  westArmEnd: { x: 500, y: 4000 },
  westArmOuter: { x: 0, y: 4000 },
  step: { x: 0, y: 1000 },
  west: { x: -600, y: 1000 },
})

describe('ceilingCovers of a border deeper than an arm of its room', () => {
  it('has no piece in the other arm, across the gap', () => {
    const run = alongSpans(side('westArmOuter', 'left'))

    const pieces = ceilingPieces(roomInput([ceiling(border(900, run))], U_WALLS))

    expect(illFormed(pieces)).toEqual([])
    expectFilled(pieces, rect([50, 450], [950, 3950]))
  })
})

/** The corners of the house with its south bay, `inMm` in from the center lines of the walls. */
function bayOutline(inMm: number): Point[] {
  const sideSum = 2800 + inMm * Math.SQRT2
  const front = inMm - 600
  const west = [
    [sideSum - inMm, inMm],
    [sideSum - front, front],
  ] as const
  const bay = [...west, ...west.map(([x, y]) => [8000 - x, y] as const).reverse()]
  return corners(
    [inMm, inMm],
    ...bay,
    [8000 - inMm, inMm],
    [8000 - inMm, 6000 - inMm],
    [inMm, 6000 - inMm],
  )
}

describe('ceilingCovers of a border in a room with a bay', () => {
  it('follows the facets into the bay, with no strip across its mouth', () => {
    const input = inputOf({
      ...houseProject(houseFloor([southBay()])),
      roomRecords: [recordOf(HOUSE_WALLS)],
      finishRegions: [ceiling(border())],
      paint: { [regionKey('cornice')]: solidTreatment(colorFromHex('#9aa583'), 'satin') },
    })

    const pieces = ceilingPieces(input)

    // The walls of this house are 150 mm thick, so its faces lie 75 mm in.
    expectBorder(pieces, bayOutline(75), bayOutline(525))
    expect([holds(pieces, 4000, 300), holds(pieces, 4000, -300)]).toEqual([false, true])
  })
})

/** Where the face of the slanted closet wall lies, `offset` mm from its center line. */
const slantedAt = (offset: number, y: number) => 3000 + (1000 + 2 * offset - y) / Math.sqrt(3)

/** A closet against the south wall, whose east side stands at 120 degrees to that wall. */
const CLOSET = [
  wall('closet-west', { x: 2000, y: 0 }, { x: 2000, y: 1000 }),
  wall('closet-north', { x: 2000, y: 1000 }, { x: 3000, y: 1000 }),
  wall('closet-east', { x: 3000, y: 1000 }, { x: 3000 + 1000 / Math.sqrt(3), y: 0 }),
]

describe('ceilingCovers of a border in a room with a closet against a wall', () => {
  it('follows the wall into the sides of the closet and halves each corner', () => {
    const input = roomInput([ceiling(border())], [...HOUSE_WALLS, ...CLOSET], HOUSE_WALLS)

    const pieces = ceilingPieces(input)

    expectBorder(
      pieces,
      corners(
        [50, 50],
        [1950, 50],
        [1950, 1050],
        [slantedAt(50, 1050), 1050],
        [slantedAt(50, 50), 50],
        [5950, 50],
        [5950, 3950],
        [50, 3950],
      ),
      corners(
        [500, 500],
        [1500, 500],
        [1500, 1500],
        [slantedAt(500, 1500), 1500],
        [slantedAt(500, 500), 500],
        [5500, 500],
        [5500, 3500],
        [500, 3500],
      ),
    )
  })
})
