import { describe, expect, it } from 'vitest'
import { createFloor, createWall } from '../model/factories'
import { wrapAroundPorch } from '../porch/porch-inside-corner-samples-test-support'
import { porchRoofBodies } from '../porch/porch-roof-bodies'
import { SAMPLE_PORCH_CONTEXT, samplePorch } from '../porch/porch-samples-test-support'
import {
  crossGableRoof,
  mainRoof,
  oneStory,
  roofOfCorners,
  sampleFloor,
} from '../roof/joined-roof-samples-test-support'
import { GABLE_KINDS, sampleRoof, SHED_KINDS } from '../roof/roof-samples-test-support'
import { porchRoofNode } from './porch-roof-node'
import {
  bottomsAt,
  expectBottomsOn,
  expectParts,
  expectTiling,
  expectTopsOnLowest,
  floorWith,
  hasTopsThatDifferAcross,
  nodeOf,
  onPlate,
  skewedGableRoof,
  strip,
  type Surface,
  wallOf,
} from './roof-gable-wall-parts-test-support'
import { roofSceneNode } from './roof-scene-node'

/** How far a gable wall with no wall under it runs past a square corner to its miter. */
const HALF_WALL_MM = 57
const GABLED_MAIN = sampleRoof(GABLE_KINDS)

describe('the gable wall of a shed roof', () => {
  const shed = sampleRoof(SHED_KINDS)
  const slope: Surface = ({ y }) => 2700 + 0.5 * y

  it.each([0, 3000])('cuts the high side to the slope, on a floor at %i mm', (elevation) => {
    const north = wallOf(roofSceneNode(shed, floorWith([], elevation)), 'north')

    expectParts(north, [
      onPlate(
        [
          [-57, 6057],
          [10057, 6057],
          [57, 5943],
          [9943, 5943],
        ],
        slope,
      ),
    ])
    expectTiling(north, 10000 * 114, HALF_WALL_MM)
  })

  it.each<[string, { outside: number; inside: number }]>([
    ['east', { outside: 10057, inside: 9943 }],
    ['west', { outside: -57, inside: 57 }],
  ])(
    'keeps the top of the %s side level across the thickness, up to the miter',
    (edgeId, { outside, inside }) => {
      const wall = wallOf(roofSceneNode(shed, floorWith()), edgeId)

      expectParts(wall, [
        onPlate(
          [
            [outside, 0],
            [inside, 0],
            [outside, 6057],
            [inside, 5943],
          ],
          slope,
        ),
      ])
      expectTiling(wall, 6000 * 114, HALF_WALL_MM)
    },
  )

  it('cuts the high side over a house wall whose outer face is on the edge', () => {
    const houseWall = createWall({ x: 0, y: 5885 }, { x: 10000, y: 5885 }, { thickness: 230 })

    const north = wallOf(roofSceneNode(shed, floorWith([houseWall])), 'north')

    expectParts(north, [
      onPlate(
        [
          [-57, 6000],
          [10057, 6000],
          [57, 5770],
          [9943, 5770],
        ],
        slope,
      ),
    ])
    expectTiling(north, 10000 * 230, HALF_WALL_MM)
  })
})

describe('the gable wall of a square gable roof', () => {
  const toRidge: Surface = ({ y }) => 2700 + 0.5 * Math.min(y, 6000 - y)

  it.each<[string, [number, number]]>([
    ['east', [9943, 10057]],
    ['west', [-57, 57]],
  ])('gives each piece of the %s side one part of four corners', (edgeId, xs) => {
    const wall = wallOf(roofSceneNode(sampleRoof(GABLE_KINDS), floorWith()), edgeId)

    expectParts(wall, [strip(xs, [0, 3000], toRidge), strip(xs, [3000, 6000], toRidge)])
    expectTiling(wall, 6000 * 114)
  })

  it('follows both slopes of a roof with a break', () => {
    const broken = sampleRoof(GABLE_KINDS, {
      pitch: 1.5,
      profile: { breaks: [{ height: 1500, pitchAbove: 0.4 }] },
    })
    const inward = (y: number) => Math.min(y, 6000 - y)
    const bent: Surface = ({ y }) => Math.min(2700 + 1.5 * inward(y), 3800 + 0.4 * inward(y))
    const runs: [number, number][] = [
      [0, 1000],
      [1000, 3000],
      [3000, 5000],
      [5000, 6000],
    ]

    const wall = wallOf(roofSceneNode(broken, floorWith()), 'east')

    expectParts(
      wall,
      runs.map((ys) => strip([9943, 10057], ys, bent)),
    )
    expectTiling(wall, 6000 * 114)
  })
})

describe('the gable wall of a gable roof whose eaves are not square to it', () => {
  const skewed = skewedGableRoof()
  const south: Surface = ({ y }) => 2700 + 0.5 * y
  const north: Surface = ({ x, y }) => 2700 + (0.5 * (x - 5 * y + 20000)) / Math.sqrt(26)
  /** The triangle of each strip, outside the edge line, where the north plane is under the plate. */
  const underPlateMm2 = (57 * 57) / 10

  it.each([
    ['east', 6000],
    ['west', 4000],
  ])('cuts the %s side to the lower plane, and only above the plate', (edgeId, lengthMm) => {
    const wall = wallOf(roofSceneNode(skewed, floorWith()), edgeId)

    expectTiling(wall, lengthMm * 114 - underPlateMm2)
    expectTopsOnLowest(wall, [south, north])
    expectBottomsOn(wall, () => 2700)
    expect(hasTopsThatDifferAcross(wall)).toBe(true)
  })
})

describe('where a gable wall stands', () => {
  it('has no wall on a gable end that another roof hides', () => {
    const cross = nodeOf(oneStory([mainRoof(), crossGableRoof()]), 'roof-gable')

    expect(cross.gableWalls.map((wall) => wall.edgeId)).toEqual(['south'])
  })

  it('has no wall on a gable end left to the other body of its line', () => {
    const twin = sampleRoof(GABLE_KINDS, { id: 'roof-twin' })

    expect(nodeOf(oneStory([GABLED_MAIN, twin]), 'roof-twin').gableWalls).toEqual([])
  })

  it('leaves the stretch of a shared line to the other body of it', () => {
    const porch = wrapAroundPorch()
    porch.outline = porch.outline.map((edge) =>
      edge.id === 'west' ? { ...edge, roofEdge: 'gable' as const } : edge,
    )
    const arms = porchRoofBodies(porch).map((body, index) => ({ ...body, id: `arm-${index}` }))

    expectTiling(wallOf(nodeOf(oneStory(arms), 'arm-0'), 'west'), 2000 * 114)
    expectTiling(wallOf(nodeOf(oneStory(arms), 'arm-1'), 'west'), 6000 * 114)
  })
})

describe('a gable wall that runs on past the outline of the roof under it', () => {
  it('has no hole where a shed below would keep rising past its high side', () => {
    const above = sampleRoof({ south: 'gable', north: 'gable', east: 'eave', west: 'eave' })
    const shed = roofOfCorners('roof-shed', [
      { point: { x: -3000, y: -2000 }, kind: 'gable' },
      { point: { x: 3000, y: -2000 }, kind: 'gable' },
      { point: { x: 3000, y: 1000 }, kind: 'gable' },
      { point: { x: -3000, y: 1000 }, kind: 'eave' },
    ])
    const floors = [
      sampleFloor('ground', 0, { roofs: [shed] }),
      sampleFloor('upper', 3000, { roofs: [above] }),
    ]

    const wall = wallOf(nodeOf({ floors }, 'roof-sample'), 'south')

    expectBottomsOn(wall, () => 2700)
    expectTiling(wall, 10000 * 114)
    expect(wall.parts).toHaveLength(2)
  })

  it('stands on the plate beyond the end of the roof whose eave it follows', () => {
    const wing = roofOfCorners('roof-wing', [
      { point: { x: -1000, y: -2000 }, kind: 'gable' },
      { point: { x: 3000, y: -2000 }, kind: 'eave' },
      { point: { x: 3000, y: 0 }, kind: 'gable' },
      { point: { x: -1000, y: 0 }, kind: 'eave' },
    ])

    const wall = wallOf(nodeOf(oneStory([GABLED_MAIN, wing]), 'roof-wing'), 'north')

    expect(bottomsAt(wall, ({ x }) => x < 0)).toEqual([2700])
    expect(bottomsAt(wall, ({ x, y }) => x > 0 && y > 0)).toEqual([2728.5])
    expectTiling(wall, 4000 * 114 - (57 * 57) / 2)
  })

  it('stands on the plate before the start of the roof whose eave it follows', () => {
    const wing = roofOfCorners('roof-wing', [
      { point: { x: 7000, y: -2000 }, kind: 'gable' },
      { point: { x: 11000, y: -2000 }, kind: 'eave' },
      { point: { x: 11000, y: 0 }, kind: 'gable' },
      { point: { x: 7000, y: 0 }, kind: 'eave' },
    ])

    const wall = wallOf(nodeOf(oneStory([GABLED_MAIN, wing]), 'roof-wing'), 'north')

    expect(bottomsAt(wall, ({ x }) => x > 10000)).toEqual([2700])
    expect(bottomsAt(wall, ({ x, y }) => x < 10000 && y > 0)).toEqual([2728.5])
    expectTiling(wall, 4000 * 114 - (57 * 57) / 2)
  })
})

describe('the gable wall of a porch roof', () => {
  const porch = samplePorch()
  porch.outline = porch.outline.map((edge) =>
    edge.id === 'east' || edge.id === 'west' ? { ...edge, roofEdge: 'gable' as const } : edge,
  )
  const slope: Surface = ({ y }) => 2700 + 0.25 * y

  it.each<[string, [number, number]]>([
    ['east', [5943, 6057]],
    ['west', [-57, 57]],
  ])('has a 114 mm part on the edge line of the %s side', (edgeId, xs) => {
    const node = porchRoofNode(porch, createFloor('Ground', SAMPLE_PORCH_CONTEXT.floor))

    const wall = wallOf(node!, edgeId)

    expectParts(wall, [strip(xs, [0, 2400], slope)])
    expectTiling(wall, 2400 * 114)
  })
})
