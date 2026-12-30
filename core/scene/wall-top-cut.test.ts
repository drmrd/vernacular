import { describe, expect, it } from 'vitest'
import { LENGTH_TOLERANCE_MM } from '../geometry/tolerance'
import { createFloor, createWall } from '../model/factories'
import type { Point } from '../model/types'
import type { RoofPoint } from '../roof/roof-body'
import { wallNetworkFor } from '../topology/wall-network-memo'
import type { WallSceneNode } from './scene-graph'
import { deriveWallNode } from './wall-node'
import { wallsOnFloor, wallTopCut } from './wall-top-cut'
import {
  expectCornerHeights,
  expectNoPartAcross,
  expectToTile,
  FLAT,
  rectangle,
} from './wall-top-test-support'

const UPPER = 3000
const LOWER = -3000

interface CutWall {
  start: Point
  end: Point
  thickness: number
  constructionProfile?: string
}

/**
 * A wall 1000 long and 100 thick on y = 0. Where no wall of its floor is thicker, its cut reaches
 * 200, four half thicknesses, past each end.
 */
const EAST: CutWall = { start: { x: 0, y: 0 }, end: { x: 1000, y: 0 }, thickness: 100 }
const NO_WALLS: readonly CutWall[] = []
const GROUND = rectangle({ x: -200, y: -50 }, { x: 1200, y: 50 })
const SAMPLES: readonly Point[] = [-163, 37, 463, 911, 1163].flatMap((x) => [
  { x, y: -31 },
  { x, y: 19 },
])

/** The cut of the wall on a floor where it stands with the `others`. */
function cutOf(
  covers: { elevation: number; pieces: RoofPoint[][] }[],
  { wall = EAST, others = NO_WALLS, elevation = 0, flatHeight = FLAT, thickestWall = 0 } = {},
): WallSceneNode['topCut'] {
  const walls = [wall, ...others].map(({ start, end, thickness, constructionProfile }, index) => ({
    ...createWall(start, end, { id: `wall-${index}`, thickness }),
    ...(constructionProfile !== undefined && { constructionProfile }),
  }))
  const floor = createFloor('Story', {
    id: 'story',
    elevation,
    defaultCeilingHeight: flatHeight,
    walls,
  })
  const nodes = walls.map((each) => deriveWallNode(floor, each))
  const onFloor = wallsOnFloor(floor, nodes, wallNetworkFor(walls))[0]!
  return wallTopCut(
    { ...onFloor, thickestWall: Math.max(thickestWall, onFloor.thickestWall) },
    covers,
  )
}

function level(height: number, low: Point, high: Point): RoofPoint[] {
  return rectangle(low, high).map((at) => ({ ...at, height }))
}

/** A level cover far wider than the wall, held by a roof on the floor at `elevation`. */
function over(height: number, elevation = 0): { elevation: number; pieces: RoofPoint[][] } {
  const pieces = [level(height, { x: -2000, y: -2000 }, { x: 2000, y: 2000 })]
  return { elevation, pieces }
}

describe('the cut of one wall', () => {
  it('gives only the ground under the roof, at the heights of the roof itself', () => {
    const slope = rectangle({ x: -600, y: -400 }, { x: 1600, y: 400 }).map((at) => ({
      ...at,
      height: FLAT + at.y / 2,
    }))

    const cut = cutOf([{ elevation: 0, pieces: [slope] }]) ?? []

    expectToTile(
      cut,
      rectangle({ x: -200, y: -50 }, { x: 1200, y: 0 }),
      SAMPLES.filter(({ y }) => y < 0),
    )
    expectCornerHeights(cut, ({ y }) => FLAT + y / 2)
  })

  it('takes its ground along the path of the wall, four half thicknesses past each end', () => {
    const wall = { start: { x: 0, y: 0 }, end: { x: 600, y: 800 }, thickness: 200 }
    const ground = [
      { x: -160, y: -380 },
      { x: 920, y: 1060 },
      { x: 760, y: 1180 },
      { x: -320, y: -260 },
    ]

    const cut = cutOf([over(2200)], { wall }) ?? []

    expectToTile(cut, ground, [
      { x: -190, y: -297 },
      { x: 293, y: 409 },
      { x: 811, y: 1067 },
    ])
    expectCornerHeights(cut, () => 2200)
  })

  it('takes its ground at the thickness of the construction profile of the wall', () => {
    const wall = { ...EAST, constructionProfile: 'solid-masonry-brick' }

    const cut = cutOf([over(2200)], { wall }) ?? []

    expectToTile(cut, rectangle({ x: -462, y: -115.5 }, { x: 1462, y: 115.5 }), [
      { x: -431, y: -97 },
      { x: -317, y: 83 },
      { x: 463, y: -71 },
      { x: 911, y: 101 },
      { x: 1417, y: 89 },
    ])
    expectCornerHeights(cut, () => 2200)
  })

  it('reaches as far past each end as a miter with the thickest wall of the floor', () => {
    const cut = cutOf([over(2200)], { thickestWall: 300 }) ?? []

    expectToTile(cut, rectangle({ x: -600, y: -50 }, { x: 1600, y: 50 }), [
      { x: -563, y: -31 },
      { x: 463, y: 19 },
      { x: 1563, y: 37 },
    ])
    expectCornerHeights(cut, () => 2200)
  })

  it('keeps the lower roof where the covers of two roofs overlap', () => {
    const west = level(2300, { x: -400, y: -200 }, { x: 600, y: 200 })
    const east = level(-800, { x: 400, y: -200 }, { x: 1600, y: 200 })

    const cut =
      cutOf([
        { elevation: 0, pieces: [west] },
        { elevation: UPPER, pieces: [east] },
      ]) ?? []

    expectToTile(cut, GROUND, SAMPLES)
    expectNoPartAcross(cut, ({ x }) => x - 400)
    expectCornerHeights(cut, (_, middle) => (middle.x < 400 ? 2300 : 2200))
  })

  it.each([
    { roof: 'on the story of the wall', elevation: 0, cover: over(2200) },
    { roof: 'on a story above the wall', elevation: 0, cover: over(-800, UPPER) },
    { roof: 'on the upper story of the wall', elevation: UPPER, cover: over(2200, UPPER) },
    { roof: 'above an upper wall', elevation: UPPER, cover: over(-800, 2 * UPPER) },
  ])('measures the height of a roof $roof from the floor of the wall', ({ elevation, cover }) => {
    const cut = cutOf([cover], { elevation }) ?? []

    expectToTile(cut, GROUND, SAMPLES)
    expectCornerHeights(cut, () => 2200)
  })

  it('cuts a wall taller than usual from its own flat height', () => {
    const cut = cutOf([over(2700)], { flatHeight: 3000 }) ?? []

    expectToTile(cut, GROUND, SAMPLES)
    expectCornerHeights(cut, () => 2700)
  })

  it.each([
    { when: 'no roof is given', covers: [], elevation: 0 },
    { when: 'a roof has no cover', covers: [{ elevation: 0, pieces: [] }], elevation: 0 },
    { when: 'the roof lies above the flat top', covers: [over(2600)], elevation: 0 },
    {
      when: 'the roof is no more than the length tolerance below the flat top',
      covers: [over(FLAT - LENGTH_TOLERANCE_MM / 2)],
      elevation: 0,
    },
    {
      when: 'the roof lies beside the wall',
      covers: [{ elevation: 0, pieces: [level(2000, { x: 0, y: 60 }, { x: 1000, y: 400 })] }],
      elevation: 0,
    },
    {
      when: 'the roof lies past the reach of the longest miter',
      covers: [{ elevation: 0, pieces: [level(2000, { x: 1210, y: -50 }, { x: 1600, y: 50 })] }],
      elevation: 0,
    },
    { when: 'the roof is on a story below', covers: [over(2200, LOWER)], elevation: 0 },
    { when: 'the roof is below an upper wall', covers: [over(2200)], elevation: UPPER },
    {
      when: 'the wall starts where it ends',
      covers: [over(2200)],
      elevation: 0,
      wall: { ...EAST, end: EAST.start },
    },
  ])('is nothing when $when', ({ covers, elevation, wall }) => {
    expect(cutOf(covers, { elevation, wall })).toBeUndefined()
  })
})

/** A wall 100 thick that runs north from the east end of `EAST`, so its outer face is at x = 1050. */
const CORNER: CutWall = { start: { x: 1000, y: 0 }, end: { x: 1000, y: 2000 }, thickness: 100 }
/** Two walls in line, 300 thick, that `EAST` runs into. The fill between the three ends at x = 1150. */
const JUNCTION: readonly CutWall[] = [
  { start: { x: 1000, y: -2000 }, end: { x: 1000, y: 0 }, thickness: 300 },
  { start: { x: 1000, y: 0 }, end: { x: 1000, y: 2000 }, thickness: 300 },
]

/** A level cover over the ground east of `fromX`, as an eave beyond the plate line. */
function eastOf(fromX: number) {
  return { elevation: 0, pieces: [level(2200, { x: fromX, y: -500 }, { x: 2000, y: 500 })] }
}

describe('the cut of a wall beside a roof that starts at its end', () => {
  it.each([
    { where: 'a free end', others: NO_WALLS, fromX: 1000 },
    { where: 'the outer face of the wall at its corner', others: [CORNER], fromX: 1050 },
    { where: 'the end of the fill at its junction', others: JUNCTION, fromX: 1150 },
  ])('is nothing where the roof starts at $where', ({ others, fromX }) => {
    expect(cutOf([eastOf(fromX)], { others })).toBeUndefined()
  })

  it.each([
    { where: 'a free end', others: NO_WALLS, fromX: 990, reach: 1200 },
    {
      where: 'the outer face of the wall at its corner',
      others: [CORNER],
      fromX: 1040,
      reach: 1200,
    },
    { where: 'the end of the fill at its junction', others: JUNCTION, fromX: 1100, reach: 1600 },
  ])('is the whole part under the roof where it starts before $where', (roof) => {
    const cut = cutOf([eastOf(roof.fromX)], { others: roof.others }) ?? []

    expectToTile(cut, rectangle({ x: roof.fromX, y: -50 }, { x: roof.reach, y: 50 }), [
      { x: roof.fromX + 7, y: -31 },
      { x: roof.reach - 13, y: 19 },
    ])
    expectCornerHeights(cut, () => 2200)
  })

  it('leaves out a part past the end beside a part that cuts the wall', () => {
    const west = { elevation: 0, pieces: [level(2100, { x: -500, y: -500 }, { x: 400, y: 500 })] }

    const cut = cutOf([west, eastOf(1050)], { others: [CORNER] }) ?? []

    expectToTile(cut, rectangle({ x: -200, y: -50 }, { x: 400, y: 50 }), [
      { x: -163, y: 19 },
      { x: 311, y: -31 },
    ])
    expectCornerHeights(cut, () => 2100)
  })
})
