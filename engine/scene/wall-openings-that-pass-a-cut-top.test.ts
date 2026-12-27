import { describe, expect, it } from 'vitest'

import {
  buildCutWindowWall,
  SILL,
  VOID_LEFT,
  VOID_RIGHT,
  type CutWindowWallCase,
} from './wall-opening-top-cut-test-support'
import {
  ALONG_X,
  AT_A_SLANT,
  at,
  BACK,
  drawnTriangles,
  expectArea,
  expectCap,
  EXTERIOR,
  expectFace,
  expectWallSurface,
  INNER,
  openEdges,
  OUTER,
  REACH,
  UNDER_THE_ROOF,
  upright,
  type DrawnTriangle,
} from './wall-top-cut-test-support'
import {
  HALF_THICKNESS,
  HEIGHT,
  SPLIT_X,
  THICKNESS,
  VOID_WIDTH,
  WALL_LENGTH,
} from './wall-test-support'

const ROOF = 2000
const TOP = ROOF - UNDER_THE_ROOF
const HEAD = 2300

/** A flat cut across the wall from before its start up to `edge`. */
const flatCutUpTo = (edge: number) => [
  [at(-REACH, OUTER, ROOF), at(edge, OUTER, ROOF), at(edge, INNER, ROOF), at(-REACH, INNER, ROOF)],
]
const WHOLE_CUT = flatCutUpTo(WALL_LENGTH + REACH)

const byRole = (triangles: DrawnTriangle[]) => ({
  reveals: triangles.filter(({ role }) => role === 'reveal'),
  others: triangles.filter(({ role }) => role !== 'reveal'),
})

describe.each([
  { where: 'along x', placement: ALONG_X },
  { where: 'at a slant', placement: AT_A_SLANT },
])('a wall $where whose top is cut below the head of its window', ({ placement }) => {
  const trianglesOf = (wall: CutWindowWallCase): DrawnTriangle[] =>
    drawnTriangles(buildCutWindowWall(wall, placement), placement)

  it('has no top over the window, and a sill and two jambs up to the top beside it', () => {
    const triangles = trianglesOf({ sill: SILL, head: HEAD, topCut: WHOLE_CUT })

    const { reveals, others } = byRole(triangles)
    expectCap(others, (WALL_LENGTH - VOID_WIDTH) * THICKNESS, () => TOP)
    expectArea(reveals, (VOID_WIDTH + 2 * (TOP - SILL)) * THICKNESS)
    expect(openEdges(triangles)).toEqual([])
  })

  it('keeps its whole top where the window lies above the cut', () => {
    const triangles = trianglesOf({ sill: ROOF + 100, head: HEAD, topCut: WHOLE_CUT })

    const { reveals, others } = byRole(triangles)
    expectCap(others, WALL_LENGTH * THICKNESS, () => TOP)
    expect(reveals).toEqual([])
    expect(openEdges(triangles)).toEqual([])
  })

  it('opens the top only as wide as a round head is there', () => {
    const triangles = trianglesOf({
      type: 'round-top-window',
      sill: SILL,
      head: HEAD,
      topCut: WHOLE_CUT,
    })

    const { others } = byRole(triangles)
    const caps = others.filter(({ role }) => role === 'top')
    const openCorners = caps
      .flatMap(({ corners }) => corners.map(({ x }) => x))
      .filter((x) => x > VOID_LEFT - 1 && x < VOID_RIGHT + 1)
    const radius = VOID_WIDTH / 2
    const halfOpen = Math.sqrt(radius ** 2 - (TOP - (HEAD - radius)) ** 2)
    // The arc is drawn as chords, which lie a little inside it.
    expect(Math.max(...openCorners.filter((x) => x < SPLIT_X))).toBeCloseTo(SPLIT_X - halfOpen, -1)
    expect(Math.min(...openCorners.filter((x) => x > SPLIT_X))).toBeCloseTo(SPLIT_X + halfOpen, -1)
    expect(openEdges(triangles)).toEqual([])
  })

  it('leaves the window open in the face where the top steps up inside it', () => {
    const triangles = trianglesOf({ sill: SILL, head: HEAD, topCut: flatCutUpTo(SPLIT_X) })

    const { reveals, others } = byRole(triangles)
    const halfVoid = VOID_WIDTH / 2
    expectCap(others, (WALL_LENGTH - halfVoid) * THICKNESS, (_, { x }) =>
      x < SPLIT_X ? TOP : HEIGHT,
    )
    expectWallSurface(upright(triangles, BACK, -SPLIT_X), (HEIGHT - HEAD) * THICKNESS)
    const hole = halfVoid * (TOP - SILL) + halfVoid * (HEAD - SILL)
    const face = SPLIT_X * TOP + (WALL_LENGTH - SPLIT_X) * HEIGHT - hole
    expectFace(upright(triangles, EXTERIOR, HALF_THICKNESS), face, 'right')
    expectArea(reveals, (VOID_WIDTH + halfVoid + (TOP - SILL) + (HEAD - SILL)) * THICKNESS)
    expect(openEdges(triangles)).toEqual([])
  })
})
