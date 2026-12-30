import { describe, expect, it } from 'vitest'
import { LENGTH_TOLERANCE_MM } from '../geometry/tolerance'
import type { Point } from '../model/types'
import type { RoofPoint } from '../roof/roof-body'
import { wallTopOver } from './wall-top'
import {
  EAVE,
  expectCornerHeights,
  expectFlatOrCut,
  expectNoPartAcross,
  expectToTile,
  expectToTileTheWall,
  FLAT,
  levelPiece,
  rectangle,
  underTheEave,
  WALL,
} from './wall-top-test-support'

/** An arm along +x and a leg along +y, meeting at the origin. */
const L_GROUND: Point[] = [
  { x: 0, y: 0 },
  { x: 1000, y: 0 },
  { x: 1000, y: 100 },
  { x: 100, y: 100 },
  { x: 100, y: 600 },
  { x: 0, y: 600 },
]

const L_SAMPLES: readonly Point[] = [
  { x: 37, y: 41 },
  { x: 463, y: 31 },
  { x: 911, y: 67 },
  { x: 31, y: 143 },
  { x: 71, y: 431 },
  { x: 43, y: 557 },
]

/** A plane that rises 1 in 4 toward +y and reaches FLAT on y = 200, partway up the leg. */
const SLOPE: RoofPoint[] = rectangle({ x: -100, y: -100 }, { x: 1100, y: 700 }).map((at) => ({
  ...at,
  height: 2350 + at.y / 4,
}))

describe('the top over a piece of ground', () => {
  it('is one flat part equal to the ground when no piece lies over it', () => {
    const parts = wallTopOver(WALL, FLAT, [])

    expect(parts).toHaveLength(1)
    expect(parts[0]).toHaveLength(WALL.length)
    expect(parts[0]).toEqual(
      expect.arrayContaining(WALL.map((corner) => ({ ...corner, height: FLAT }))),
    )
  })

  it('follows a piece below the flat top and splits on the line where the piece crosses it', () => {
    const parts = wallTopOver(WALL, FLAT, [EAVE])

    expectToTileTheWall(parts)
    expectNoPartAcross(parts, ({ y }) => y)
    expectCornerHeights(parts, underTheEave)
    expectFlatOrCut(parts)
  })

  it('steps up to the flat top where a piece ends partway over the ground', () => {
    const parts = wallTopOver(WALL, FLAT, [levelPiece(2300, 600, 1200)])

    expectToTileTheWall(parts)
    expectNoPartAcross(parts, ({ x }) => x - 600)
    expectCornerHeights(parts, (_, middle) => (middle.x < 600 ? FLAT : 2300))
    expectFlatOrCut(parts)
  })

  it.each([
    ['counterclockwise', L_GROUND],
    ['clockwise', [...L_GROUND].reverse()],
  ])('tiles an L-shaped ground listed %s with counterclockwise parts', (_winding, ground) => {
    const parts = wallTopOver(ground, FLAT, [SLOPE])

    expectToTile(parts, L_GROUND, L_SAMPLES)
    expectCornerHeights(parts, ({ y }) => Math.min(FLAT, 2350 + y / 4))
    expectFlatOrCut(parts)
  })

  it('cuts only for a piece more than the length tolerance below the flat top', () => {
    const within = levelPiece(FLAT - LENGTH_TOLERANCE_MM / 2, -100, 1100)
    const beyond = levelPiece(FLAT - 10 * LENGTH_TOLERANCE_MM, -100, 1100)

    const uncut: RoofPoint[] = wallTopOver(WALL, FLAT, [within]).flat()
    const cut: RoofPoint[] = wallTopOver(WALL, FLAT, [beyond]).flat()

    expect(uncut.map((corner) => corner.height)).toEqual(uncut.map(() => FLAT))
    expect(Math.max(...cut.map((corner) => corner.height))).toBeLessThan(FLAT)
  })

  it('does not split where a piece rises above the flat top by less than the tolerance', () => {
    const grazing = rectangle({ x: -100, y: -50 }, { x: 1100, y: 50 }).map((at) => ({
      ...at,
      height: at.y < 0 ? FLAT - 3 * LENGTH_TOLERANCE_MM : FLAT + LENGTH_TOLERANCE_MM / 2,
    }))

    const parts = wallTopOver(WALL, FLAT, [grazing])

    expect(parts).toHaveLength(1)
    expectToTileTheWall(parts)
    expectFlatOrCut(parts)
  })
})
