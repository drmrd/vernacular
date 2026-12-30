import { describe, it } from 'vitest'

import { buildCutWindowWall, SILL } from './wall-opening-top-cut-test-support'
import {
  ALONG_X,
  AT_A_SLANT,
  at,
  drawnTriangles,
  expectArea,
  expectFace,
  EXTERIOR,
  INNER,
  INTERIOR,
  OUTER,
  REACH,
  UNDER_THE_ROOF,
  upright,
} from './wall-top-cut-test-support'
import { HALF_THICKNESS, THICKNESS, VOID_WIDTH, WALL_LENGTH } from './wall-test-support'

const ROOF = 2400
const TOP = ROOF - UNDER_THE_ROOF
const WHOLE_CUT = [
  [
    at(-REACH, OUTER, ROOF),
    at(WALL_LENGTH + REACH, OUTER, ROOF),
    at(WALL_LENGTH + REACH, INNER, ROOF),
    at(-REACH, INNER, ROOF),
  ],
]
/** The window stands with one side on the end of the wall. */
const CENTER = WALL_LENGTH - VOID_WIDTH / 2

describe.each([
  { where: 'along x', placement: ALONG_X },
  { where: 'at a slant', placement: AT_A_SLANT },
])('a window kept at a mitered corner of a wall $where under a cut', ({ placement }) => {
  it.each([
    { head: 'below the top', height: 2100 },
    { head: 'above the top', height: 2500 },
  ])('is cut from both faces up to the miter, with its head $head', ({ height }) => {
    const triangles = drawnTriangles(
      buildCutWindowWall(
        {
          sill: SILL,
          head: height,
          center: CENTER,
          topCut: WHOLE_CUT,
          turnsTo: { x: WALL_LENGTH, y: WALL_LENGTH },
        },
        placement,
      ),
      placement,
    )

    const cutHeight = Math.min(height, TOP) - SILL
    const faceUpToMiter = (reach: number): number =>
      (WALL_LENGTH + reach) * TOP - (VOID_WIDTH + reach) * cutHeight
    const outer = upright(triangles, EXTERIOR, HALF_THICKNESS)
    expectFace(outer, faceUpToMiter(HALF_THICKNESS), 'right')
    const inner = upright(triangles, INTERIOR, HALF_THICKNESS)
    expectFace(inner, faceUpToMiter(-HALF_THICKNESS), 'left')
    const reveals = triangles.filter(({ role }) => role === 'reveal')
    const linedAcross = height > TOP ? VOID_WIDTH : 2 * VOID_WIDTH
    expectArea(reveals, (linedAcross + cutHeight) * THICKNESS)
    const top = triangles.filter(({ role }) => role === 'top')
    const open = height > TOP ? VOID_WIDTH : 0
    expectArea(top, (WALL_LENGTH - open) * THICKNESS)
  })
})
