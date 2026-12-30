import { describe, expect, it } from 'vitest'
import type { Point } from '../model/types'
import { atHeight, type RoofPoint } from '../roof/roof-body'
import { wallTopOver } from './wall-top'
import {
  EAVE,
  expectCornerHeights,
  expectFlatOrCut,
  expectNoPartAcross,
  expectToTileTheWall,
  FLAT,
  levelPiece,
  rectangle,
  underTheEave,
  WALL,
} from './wall-top-test-support'

const FAR: Point = { x: 800_000, y: -600_000 }
const COS = 0.8
const SIN = 0.6

/** The wall's own frame turned by atan(3/4) and moved far from the origin. */
function toPlan({ x, y }: Point): Point {
  return { x: FAR.x + COS * x - SIN * y, y: FAR.y + SIN * x + COS * y }
}

function toWall({ x, y }: Point): Point {
  const offset = { x: x - FAR.x, y: y - FAR.y }
  return { x: COS * offset.x + SIN * offset.y, y: COS * offset.y - SIN * offset.x }
}

/** A plane that rises 1 in 2 toward +y, on the far side of the hip line x = y + 550. */
const underSouthEave = ({ y }: Point): number => 2390 + y / 2
/** A plane that rises 1 in 2 toward +x, on the near side of the hip line. */
const underWestEave = ({ x }: Point): number => 2390 + (x - 550) / 2
const pastHip = ({ x, y }: Point): number => x - y - 550

function hipPiece(corners: Point[], heightAt: (at: Point) => number): RoofPoint[] {
  return corners.map((at) => atHeight(toPlan(at), heightAt(at)))
}

const SOUTH_HIP = hipPiece(
  [
    { x: 350, y: -200 },
    { x: 1100, y: -200 },
    { x: 1100, y: 200 },
    { x: 750, y: 200 },
  ],
  underSouthEave,
)
const WEST_HIP = hipPiece(
  [
    { x: -100, y: -200 },
    { x: 350, y: -200 },
    { x: 750, y: 200 },
    { x: -100, y: 200 },
  ],
  underWestEave,
)

const LOW = levelPiece(2200, 400, 1100)
const HIGH = levelPiece(2300, -100, 600)

describe('the top over a piece of ground under several pieces', () => {
  it.each([
    ['higher', [HIGH, LOW]],
    ['lower', [LOW, HIGH]],
  ])('takes the lower level piece where two overlap, the %s one listed first', (_, pieces) => {
    const parts = wallTopOver(WALL, FLAT, pieces)

    expectToTileTheWall(parts)
    expectNoPartAcross(parts, ({ x }) => x - 400)
    expectCornerHeights(parts, (_corner, middle) => (middle.x < 400 ? 2300 : 2200))
  })

  it('takes the lower of two sloped pieces on each side of the line where they cross', () => {
    // One rises from 2100 at x = 0 to 2300 at x = 1000, the other falls; they meet at x = 500.
    const ends = rectangle({ x: -100, y: -200 }, { x: 1100, y: 200 })
    const rising = ends.map((at) => ({ ...at, height: at.x < 0 ? 2080 : 2320 }))
    const falling = ends.map((at) => ({ ...at, height: at.x < 0 ? 2320 : 2080 }))

    const parts = wallTopOver(WALL, FLAT, [rising, falling])

    expectToTileTheWall(parts)
    expectNoPartAcross(parts, ({ x }) => x - 500)
    expectCornerHeights(parts, ({ x }) => (x < 500 ? 2100 + x / 5 : 2300 - x / 5))
  })

  it('takes the lowest of three pieces that overlap', () => {
    const pieces = [
      levelPiece(2250, 200, 1100),
      levelPiece(2200, 500, 800),
      levelPiece(2300, -100, 700),
    ]

    const parts = wallTopOver(WALL, FLAT, pieces)

    expectToTileTheWall(parts)
    for (const line of [200, 500, 800]) expectNoPartAcross(parts, ({ x }) => x - line)
    expectCornerHeights(parts, (_, { x }) => {
      if (x < 200) return 2300
      return x > 500 && x < 800 ? 2200 : 2250
    })
  })

  it('follows each side of a hip over a turned wall far from the origin', () => {
    const wall = WALL.map(toPlan)

    const parts = wallTopOver(wall, FLAT, [SOUTH_HIP, [...WEST_HIP].reverse()])

    const local = parts.map((part) => part.map((corner) => atHeight(toWall(corner), corner.height)))
    expectToTileTheWall(local)
    expectFlatOrCut(local)
    const cut = local.filter((part) => part.some((corner) => corner.height < FLAT))
    expectNoPartAcross(cut, pastHip)
    expectCornerHeights(local, (corner) =>
      Math.min(FLAT, underSouthEave(corner), underWestEave(corner)),
    )
  })

  it('gives one layer for two equal pieces in one plane', () => {
    const copy = EAVE.map((corner) => ({ ...corner }))

    const parts = wallTopOver(WALL, FLAT, [EAVE, copy])

    expectToTileTheWall(parts)
    expectCornerHeights(parts, underTheEave)
  })

  it('makes no split for a copy of a piece that differs from it by rounding noise', () => {
    // The copy crosses the piece at x = 500, by a millionth of a millimeter at each end.
    const copy = EAVE.map((corner) => ({
      ...corner,
      height: corner.height + (corner.x < 0 ? 1e-6 : -1e-6),
    }))
    const alone = wallTopOver(WALL, FLAT, [EAVE])

    const parts = wallTopOver(WALL, FLAT, [EAVE, copy])

    expect(parts).toHaveLength(alone.length)
    expectToTileTheWall(parts)
    expectCornerHeights(parts, underTheEave)
  })

  it('cuts nothing for a piece too thin to have a plane', () => {
    const sliver = [
      { x: 0, y: 0, height: 2000 },
      { x: 500, y: 0, height: 2100 },
      { x: 1000, y: 0, height: 2200 },
    ]

    const parts = wallTopOver(WALL, FLAT, [sliver])

    expect(parts).toEqual(wallTopOver(WALL, FLAT, []))
  })

  it.each([
    ['lies beside the ground', levelPiece(2000, 2000, 3000)],
    [
      'is nowhere below the flat top over the ground',
      rectangle({ x: 800, y: -200 }, { x: 1200, y: 200 }).map((at) => ({
        ...at,
        height: FLAT + 10 + (at.x - 800),
      })),
    ],
  ])('leaves another cut as it is beside a piece that %s', (_, idle) => {
    const parts = wallTopOver(WALL, FLAT, [levelPiece(2300, -100, 500), idle])

    expectToTileTheWall(parts)
    expectCornerHeights(parts, (_corner, middle) => (middle.x < 500 ? 2300 : FLAT))
  })
})
