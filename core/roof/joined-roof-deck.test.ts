import { describe, expect, it } from 'vitest'
import { pointInPolygon } from '../geometry/polygon'
import { roofBodyPlanes } from '../index'
import type { Point } from '../model/types'
import { deriveJoinedRoofGeometry } from './joined-roof-geometry'
import {
  expectPieces,
  type PieceSpec,
  wallOn,
  wallsOf,
} from './joined-gable-end-walls-test-support'
import { between, ofKind } from './joined-roof-lines-test-support'
import { oneStory, placedOf } from './joined-roof-samples-test-support'
import { placedRoofBodies } from './placed-roof-bodies'
import type { RoofFace } from './roof-faces'
import type { RoofGeometry } from './roof-geometry'
import { eaveHeightPlane, hiddenRegions } from './roof-hidden-regions'
import { isSameLineSet } from './roof-samples-test-support'
import { crossWingRoof, mansardDeckRoof } from './two-plane-roof-samples-test-support'
import {
  AREA_PRECISION_DIGITS,
  hasCornerAt,
  liesInAPiece,
  othersOf,
  piecesArea,
  piecesOn,
  wholeFacesOf,
} from './visible-roof-faces-test-support'

const DECK_HEIGHT_MM = 5000
const WING_ENDING_ON_THE_DECK_MM = 3500
const WING_THROUGH_THE_DECK_MM = 9000
const DECK_AREA_MM2 = 8000 * 6000
const HEIGHT_TOLERANCE_MM = 0.01
const DECK_WEST_MM = 1000
const DECK_EAST_MM = 9000
const DECK_SOUTH_MM = 1000
const DECK_NORTH_MM = 7000

/*
 * The decked mansard is level at 3000 + 2000 = 5000 inside the rectangle (1000, 1000) to (9000,
 * 7000), and its lower south plane stands at 3000 + 2y. The wing has pitch 1 from its eaves at
 * x = 2000 and x = 8000, so it stands at 3000 + t, t being the distance in from an eave, and its
 * ridge on x = 5000 is at 6000.
 *
 * The wing is level with the lower south plane along y = t / 2, which reaches the deck edge at
 * t = 2000, that is at x = 4000 and x = 6000. There it is level with the deck, so a valley runs
 * on along x = 4000 and x = 6000 at 5000, as far as the north end of the wing. Between those
 * lines the wing stands above the deck, 2000 mm wide, and the deck under it is hidden.
 *
 * A wing that ends at y = 3500 hides 2000 * (3500 - 1000) = 5,000,000 of the 8000 * 6000 =
 * 48,000,000 deck. One that runs through the deck hides 2000 * 6000 = 12,000,000.
 */
const VALLEYS_ON_THE_LOWER_SLOPES = [
  between([2000, 0, 3000], [4000, 1000, 5000]),
  between([8000, 0, 3000], [6000, 1000, 5000]),
]
const WING_AREA_ON_ONE_SIDE_MM2 = 10_500_000
const DECK_UNDER_THE_SHORT_WING_MM2 = 2000 * 2500
const DECK_UNDER_THE_LONG_WING_MM2 = 2000 * 6000
const WALL_ON_THE_OPEN_GABLE: PieceSpec[] = [
  [0, 3000, 3000, 6000, 3000, 3000],
  [3000, 6000, 6000, 3000, 3000, 3000],
]

type Plan = ReturnType<typeof oneStory>

function projectWith(northY: number): Plan {
  return oneStory([mansardDeckRoof(), crossWingRoof({ northY })])
}

function joinedGeometryOf(project: Plan, roofId: string): RoofGeometry {
  const placed = placedOf(project, roofId)
  return deriveJoinedRoofGeometry(placed, othersOf(placedRoofBodies(project), placed))
}

function numbersIn(value: unknown): number[] {
  if (typeof value === 'number') return [value]
  if (typeof value === 'object' && value !== null) return Object.values(value).flatMap(numbersIn)
  return []
}

function deckPiecesOf({ faces }: RoofGeometry): RoofFace[] {
  return faces.filter(({ deck }) => deck === true)
}

/** The area of the whole deck of the mansard, as it is when no wing covers it. */
function wholeDeckArea(project: Plan): number {
  return piecesArea(wholeFacesOf(project, 'mansard-deck').filter(({ deck }) => deck === true))
}

/** The regions of the deck plane of the mansard that the wing stands above, on the whole plane. */
function hiddenDeckRegions(project: Plan): Point[][] {
  const main = placedOf(project, 'mansard-deck')
  const deck = roofBodyPlanes(main.body.roof).find((plane) => plane.deck === true)
  if (deck === undefined) throw new Error('the mansard has no deck plane')
  return hiddenRegions(
    { plane: eaveHeightPlane(main, deck), order: main.order },
    placedOf(project, 'cross-wing'),
  )
}

function liesInARegion(regions: readonly Point[][], point: Point): boolean {
  return regions.some((region) => pointInPolygon(point, region))
}

describe('a decked mansard crossed by a gable wing that ends on its deck', () => {
  const project = projectWith(WING_ENDING_ON_THE_DECK_MM)
  const main = joinedGeometryOf(project, 'mansard-deck')
  const wing = joinedGeometryOf(project, 'cross-wing')

  it('meets the wing along valleys, level at the deck height wherever the wing meets the deck', () => {
    const valleys = ofKind([...main.lines, ...wing.lines], 'valley')

    expect(
      isSameLineSet(valleys, [
        ...VALLEYS_ON_THE_LOWER_SLOPES,
        between([4000, 1000, 5000], [4000, 3500, 5000]),
        between([6000, 1000, 5000], [6000, 3500, 5000]),
      ]),
    ).toBe(true)
    const onTheDeck = valleys.filter(({ from, to }) => Math.min(from.y, to.y) >= DECK_SOUTH_MM)
    expect(onTheDeck).toHaveLength(2)
    for (const { from, to } of onTheDeck) {
      expect(from.height).toBeCloseTo(DECK_HEIGHT_MM)
      expect(to.height).toBeCloseTo(DECK_HEIGHT_MM)
    }
  })

  it('stops the south break line of the deck where the wing meets it and keeps the other three whole', () => {
    expect(
      isSameLineSet(ofKind(main.lines, 'break'), [
        between([1000, 1000, 5000], [4000, 1000, 5000]),
        between([6000, 1000, 5000], [9000, 1000, 5000]),
        between([9000, 1000, 5000], [9000, 7000, 5000]),
        between([9000, 7000, 5000], [1000, 7000, 5000]),
        between([1000, 7000, 5000], [1000, 1000, 5000]),
      ]),
    ).toBe(true)
  })

  it('keeps the four lower hips as hips, gives the deck no ridge, and ends the wall of the wing on the deck', () => {
    expect(ofKind(main.lines, 'hip')).toHaveLength(4)
    expect(ofKind(main.lines, 'ridge')).toEqual([])
    expect(
      isSameLineSet(ofKind(main.lines, 'abutment'), [
        between([4000, 3500, 5000], [6000, 3500, 5000]),
      ]),
    ).toBe(true)
  })

  it('hides the part of the deck under the wing and shows the rest of it', () => {
    const pieces = deckPiecesOf(main)

    expect(piecesArea(pieces)).toBeCloseTo(
      DECK_AREA_MM2 - DECK_UNDER_THE_SHORT_WING_MM2,
      AREA_PRECISION_DIGITS,
    )
    expect(liesInAPiece(pieces, { x: 5000, y: 2000 })).toBe(false)
    expect(liesInAPiece(pieces, { x: 4100, y: 3400 })).toBe(false)
    expect(liesInAPiece(pieces, { x: 3900, y: 2000 })).toBe(true)
    expect(liesInAPiece(pieces, { x: 6100, y: 2000 })).toBe(true)
    expect(liesInAPiece(pieces, { x: 5000, y: 3600 })).toBe(true)
  })

  it('adds up, with the part under the wing, to the whole deck', () => {
    const hidden = hiddenDeckRegions(project)

    expect(wholeDeckArea(project)).toBeCloseTo(DECK_AREA_MM2, AREA_PRECISION_DIGITS)
    expect(piecesArea(deckPiecesOf(main)) + DECK_UNDER_THE_SHORT_WING_MM2).toBeCloseTo(
      wholeDeckArea(project),
      AREA_PRECISION_DIGITS,
    )
    expect(liesInARegion(hidden, { x: 5000, y: 2000 })).toBe(true)
    expect(liesInARegion(hidden, { x: 3900, y: 2000 })).toBe(false)
    expect(liesInARegion(hidden, { x: 5000, y: 3600 })).toBe(false)
  })

  it('keeps every piece of the deck a deck piece, at the deck height, with no edge', () => {
    const pieces = deckPiecesOf(main)

    expect(pieces.length).toBeGreaterThan(1)
    for (const piece of pieces) {
      expect(piece.edgeId).toBeUndefined()
      expect(piece.tier).toBe(1)
      for (const corner of piece.corners) expect(corner.height).toBeCloseTo(DECK_HEIGHT_MM)
    }
  })

  it.each(['west', 'east'])(
    'shows the %s plane of the wing only where it rises above the house',
    (edgeId) => {
      const pieces = piecesOn(wing.faces, edgeId)

      expect(piecesArea(pieces)).toBeCloseTo(WING_AREA_ON_ONE_SIDE_MM2, AREA_PRECISION_DIGITS)
      expect(hasCornerAt(pieces, { x: 5000, y: 3500, height: 6000 })).toBe(true)
      expect(liesInAPiece(pieces, { x: 3000, y: 2000 })).toBe(false)
      expect(liesInAPiece(pieces, { x: 7000, y: 2000 })).toBe(false)
      expect(liesInAPiece(pieces, { x: 5000, y: 2000 })).toBe(true)
    },
  )

  it('shows no corner of the wing over the deck below the deck height', () => {
    const corners = wing.faces.flatMap((face) => face.corners)
    const overTheDeck = corners.filter(
      ({ x, y }) =>
        x >= DECK_WEST_MM && x <= DECK_EAST_MM && y >= DECK_SOUTH_MM && y <= DECK_NORTH_MM,
    )

    expect(overTheDeck.length).toBeGreaterThan(0)
    for (const { height } of overTheDeck) {
      expect(height).toBeGreaterThanOrEqual(DECK_HEIGHT_MM - HEIGHT_TOLERANCE_MM)
    }
  })

  it('cuts the north gable wall of the wing to the triangle that stands above the deck', () => {
    const walls = wallsOf(project, 'cross-wing')

    expectPieces(wallOn(walls, 'north'), [
      [2000, 3000, 5000, 6000, 5000, 5000],
      [3000, 4000, 6000, 5000, 5000, 5000],
    ])
    expectPieces(wallOn(walls, 'south'), WALL_ON_THE_OPEN_GABLE)
  })

  it('has faces, lines, and walls with finite coordinates', () => {
    const everything = [
      main,
      wing,
      wallsOf(project, 'cross-wing'),
      wallsOf(project, 'mansard-deck'),
    ]

    expect(numbersIn(everything).filter((number) => !Number.isFinite(number))).toStrictEqual([])
  })
})

describe('a decked mansard crossed by a gable wing that runs through its deck', () => {
  const project = projectWith(WING_THROUGH_THE_DECK_MM)
  const main = joinedGeometryOf(project, 'mansard-deck')
  const wing = joinedGeometryOf(project, 'cross-wing')

  it('meets the wing along level valleys the length of the deck and four on the lower slopes', () => {
    expect(
      isSameLineSet(ofKind([...main.lines, ...wing.lines], 'valley'), [
        ...VALLEYS_ON_THE_LOWER_SLOPES,
        between([2000, 8000, 3000], [4000, 7000, 5000]),
        between([8000, 8000, 3000], [6000, 7000, 5000]),
        between([4000, 1000, 5000], [4000, 7000, 5000]),
        between([6000, 1000, 5000], [6000, 7000, 5000]),
      ]),
    ).toBe(true)
  })

  it('breaks the south and north break lines at the wing and ends no wall on the deck', () => {
    expect(
      isSameLineSet(ofKind(main.lines, 'break'), [
        between([1000, 1000, 5000], [4000, 1000, 5000]),
        between([6000, 1000, 5000], [9000, 1000, 5000]),
        between([1000, 7000, 5000], [4000, 7000, 5000]),
        between([6000, 7000, 5000], [9000, 7000, 5000]),
        between([9000, 1000, 5000], [9000, 7000, 5000]),
        between([1000, 1000, 5000], [1000, 7000, 5000]),
      ]),
    ).toBe(true)
    expect(ofKind(main.lines, 'abutment')).toEqual([])
    expect(ofKind(main.lines, 'ridge')).toEqual([])
  })

  it('cuts the deck into two pieces and hides the strip under the wing', () => {
    const pieces = deckPiecesOf(main)

    expect(pieces).toHaveLength(2)
    expect(piecesArea(pieces)).toBeCloseTo(
      DECK_AREA_MM2 - DECK_UNDER_THE_LONG_WING_MM2,
      AREA_PRECISION_DIGITS,
    )
    expect(liesInAPiece(pieces, { x: 5000, y: 4000 })).toBe(false)
    expect(liesInAPiece(pieces, { x: 3000, y: 4000 })).toBe(true)
    expect(liesInAPiece(pieces, { x: 7000, y: 4000 })).toBe(true)
  })

  it('leaves a wing wall of the full gable at the north end, outside the house', () => {
    expectPieces(wallOn(wallsOf(project, 'cross-wing'), 'north'), WALL_ON_THE_OPEN_GABLE)
  })

  it('has faces and lines with finite coordinates', () => {
    expect(numbersIn([main, wing]).filter((number) => !Number.isFinite(number))).toStrictEqual([])
  })
})
