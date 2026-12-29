import { describe, expect, it } from 'vitest'
import { pointInPolygon, polygonArea } from '../geometry/polygon'
import { finishRegionProblems, finishRegionRef, wallFaceCovers } from '../index'
import type { FacePolygon, FinishRegionInput } from '../index'
import type {
  AlongRef,
  FinishRegion,
  FinishRegionScope,
  HeightRef,
  OutlineCorner,
  WallFaceId,
} from '../model/finish-regions'
import type { Point } from '../model/types'
import {
  LEFT,
  OUTSIDE,
  atCenter,
  atEnd,
  atStart,
  fromBottom,
  fromMiddle,
  fromTop,
  houseInput,
  houseWallsBetween,
  partitioned,
  side,
} from './finish-region-covers-test-support'
import { wall } from './outdoor-faces-test-support'

const SOUTH_LEFT = side('south', 'left')

const corner = (along: AlongRef, up: HeightRef): OutlineCorner => ({ along, up })

function outline(
  corners: readonly OutlineCorner[],
  face: WallFaceId = SOUTH_LEFT,
  scope: FinishRegionScope = LEFT,
): FinishRegion {
  return { id: 'panel', scope, parts: [{ kind: 'outline', ...face, corners }] }
}

function piecesOn(input: FinishRegionInput, { wallId, side: which }: WallFaceId): FacePolygon[] {
  return wallFaceCovers(input)
    .filter((face) => face.wallId === wallId && face.side === which)
    .flatMap(({ covers }) => covers.flatMap(({ pieces }) => pieces))
}

const areaOf = (pieces: readonly FacePolygon[]) =>
  Math.round(pieces.reduce((sum, piece) => sum + Math.abs(polygonArea(piece)), 0))

const holds = (pieces: readonly FacePolygon[], x: number, y: number) =>
  pieces.some((piece) => pointInPolygon({ x, y }, piece))

const placeOf = ({ x, y }: Point) => `${Math.round(x)},${Math.round(y)}`

/** Each corner of the pieces once, in a fixed order. */
const cornersOf = (pieces: readonly FacePolygon[]) =>
  [...new Set(pieces.flatMap((piece) => piece.map(placeOf)))].sort()

/** True when the outline turns one way only. */
function isConvex(piece: FacePolygon): boolean {
  const turns = piece.map((from, index) => {
    const via = piece[(index + 1) % piece.length]!
    const to = piece[(index + 2) % piece.length]!
    return Math.sign((via.x - from.x) * (to.y - via.y) - (via.y - from.y) * (to.x - via.x))
  })
  return !(turns.includes(1) && turns.includes(-1))
}

const DIAGONAL = [
  corner(atStart(0), fromBottom(0)),
  corner(atEnd(0), fromBottom(0)),
  corner(atStart(0), fromTop(0)),
]

describe('wallFaceCovers of an outline from corner to corner', () => {
  it('covers the triangle under the diagonal, half of the face', () => {
    const region = outline(DIAGONAL)
    const input = houseInput({ regions: [region] })

    const pieces = piecesOn(input, SOUTH_LEFT)

    expect(cornersOf(pieces)).toEqual(['2950,0', '50,0', '50,2400'])
    expect(areaOf(pieces)).toBe((2900 * 2400) / 2)
    const surfaces = wallFaceCovers(input).flatMap(({ covers }) => covers.map((c) => c.surface))
    expect(surfaces).toEqual([finishRegionRef(region)])
  })

  it('still runs from corner to corner when the wall is longer and the ceiling higher', () => {
    const walls = partitioned(houseWallsBetween(-1000))
    const input = { ...houseInput({ walls, regions: [outline(DIAGONAL)] }), wallTopMm: 3000 }

    const pieces = piecesOn(input, SOUTH_LEFT)

    expect(cornersOf(pieces)).toEqual(['3950,0', '50,0', '50,3000'])
  })
})

/** An L: the whole width up to 900 mm, and the first 600 mm of it up to the top. */
const L_SHAPE = [
  corner(atStart(0), fromBottom(0)),
  corner(atEnd(0), fromBottom(0)),
  corner(atEnd(0), fromBottom(900)),
  corner(atStart(600), fromBottom(900)),
  corner(atStart(600), fromTop(0)),
  corner(atStart(0), fromTop(0)),
]

describe('wallFaceCovers of an outline in the shape of an L', () => {
  it.each([
    ['counterclockwise', L_SHAPE],
    ['clockwise', [...L_SHAPE].reverse()],
  ])('gives convex pieces that fill the L, with corners listed %s', (_, corners) => {
    const input = houseInput({ regions: [outline(corners)] })

    const pieces = piecesOn(input, SOUTH_LEFT)

    expect(areaOf(pieces)).toBe(2900 * 900 + 600 * 1500)
    expect(pieces.map(isConvex)).toEqual(pieces.map(() => true))
    expect([holds(pieces, 350, 2000), holds(pieces, 2000, 400)]).toEqual([true, true])
    expect([holds(pieces, 1800, 1800), holds(pieces, 700, 950)]).toEqual([false, false])
    expect(finishRegionProblems(input)).toEqual([])
  })

  it('takes a corner in the middle of a straight edge, as one added to a side', () => {
    const corners = [
      corner(atStart(0), fromBottom(0)),
      corner(atCenter(0), fromBottom(0)),
      corner(atEnd(0), fromBottom(0)),
      corner(atEnd(0), fromBottom(900)),
      corner(atStart(0), fromBottom(900)),
    ]
    const input = houseInput({ regions: [outline(corners)] })

    expect(areaOf(piecesOn(input, SOUTH_LEFT))).toBe(2900 * 900)
    expect(finishRegionProblems(input)).toEqual([])
  })
})

/** A rectangle from the floor to 900 mm between two distances along the wall. */
const low = (from: AlongRef, to: AlongRef) => [
  corner(from, fromBottom(0)),
  corner(to, fromBottom(0)),
  corner(to, fromBottom(900)),
  corner(from, fromBottom(900)),
]

/** Walls against the south wall that leave two visible stretches of its face in the left room. */
const CLOSET = [
  wall('closet-west', { x: 1000, y: 0 }, { x: 1000, y: 800 }),
  wall('closet-north', { x: 1000, y: 800 }, { x: 2000, y: 800 }),
  wall('closet-east', { x: 2000, y: 800 }, { x: 2000, y: 0 }),
]

describe('wallFaceCovers of an outline with corners beyond the face', () => {
  it('cuts a slanted edge where it leaves the face', () => {
    const corners = [
      corner(atStart(0), fromBottom(0)),
      corner(atStart(5800), fromBottom(0)),
      corner(atStart(0), fromTop(0)),
    ]

    const pieces = piecesOn(houseInput({ regions: [outline(corners)] }), SOUTH_LEFT)

    expect(cornersOf(pieces)).toEqual(['2950,0', '2950,1200', '50,0', '50,2400'])
    expect(areaOf(pieces)).toBe((2900 * (2400 + 1200)) / 2)
  })

  it('ends at the floor, the ceiling, and both ends of the face', () => {
    const corners = [
      corner(atStart(-500), fromBottom(-300)),
      corner(atEnd(-500), fromBottom(-300)),
      corner(atEnd(-500), fromTop(-300)),
      corner(atStart(-500), fromTop(-300)),
    ]

    const pieces = piecesOn(houseInput({ regions: [outline(corners)] }), SOUTH_LEFT)

    expect(cornersOf(pieces)).toEqual(['2950,0', '2950,2400', '50,0', '50,2400'])
    expect(areaOf(pieces)).toBe(2900 * 2400)
  })

  it('covers only the stretch in its room of a side that passes two rooms', () => {
    const region = outline(low(atStart(1000), atStart(5000)))

    const pieces = piecesOn(houseInput({ regions: [region] }), SOUTH_LEFT)

    expect(cornersOf(pieces)).toEqual(['1050,0', '1050,900', '2950,0', '2950,900'])
    expect(areaOf(pieces)).toBe(1900 * 900)
  })

  it('gives no piece for a visible stretch of its face that it does not reach', () => {
    const walls = [...partitioned(), ...CLOSET]
    const piecesTo = (to: AlongRef) => {
      const input = houseInput({ walls, regions: [outline(low(atStart(0), to))] })
      return piecesOn(input, SOUTH_LEFT).map((piece) => cornersOf([piece]))
    }

    expect(piecesTo(atEnd(0))).toHaveLength(2)
    expect(piecesTo(atStart(600))).toEqual([['50,0', '50,900', '650,0', '650,900']])
  })

  it('leaves bare the place where a garden wall splits an outdoor face', () => {
    const garden = wall('garden', { x: 3000, y: 0 }, { x: 3000, y: -2000 })
    const face = side('south', 'right')
    const region = outline(low(atStart(0), atEnd(0)), face, OUTSIDE)
    const walls = [...partitioned(), garden]

    const pieces = piecesOn(houseInput({ walls, regions: [region] }), face)

    expect(areaOf(pieces)).toBe((3000 + 3000) * 900)
    expect([2000, 3000, 4000].map((x) => holds(pieces, x, 400))).toEqual([true, false, true])
  })
})

describe('wallFaceCovers of an outline at the height the plan shows', () => {
  it('holds a place at 1200 mm only where the outline is, and on no other side', () => {
    const corners = [
      corner(atCenter(-600), fromBottom(0)),
      corner(atCenter(600), fromBottom(0)),
      corner(atCenter(0), fromMiddle(1200)),
    ]
    const input = houseInput({ regions: [outline(corners)] })

    const pieces = piecesOn(input, SOUTH_LEFT)

    const held = [1190, 1210, 1790, 1810].map((x) => holds(pieces, x, 1200))
    expect(held).toEqual([false, true, true, false])
    const covered = wallFaceCovers(input).filter(({ covers }) => covers.length > 0)
    expect(covered.map((face) => `${face.wallId} ${face.side}`)).toEqual(['south left'])
  })
})
