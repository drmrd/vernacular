import { describe, expect, it } from 'vitest'
import { createEmptyProject, createFloor, createWall } from '../model/factories'
import type { Project, Wall } from '../model/types'
import { wrapAroundPorch } from '../porch/porch-inside-corner-samples-test-support'
import { porchRoofBodies } from '../porch/porch-roof-bodies'
import { SAMPLE_PORCH_CONTEXT, samplePorch } from '../porch/porch-samples-test-support'
import {
  crossGableRoof,
  mainRoof,
  oneStory,
  roofOfCorners,
  sampleFloor,
  shortGableRoof,
} from '../roof/joined-roof-samples-test-support'
import { GABLE_KINDS, sampleRoof, SHED_KINDS } from '../roof/roof-samples-test-support'
import { porchRoofNode } from './porch-roof-node'
import {
  bottomsByFace,
  type CornerRow,
  expectBottomsOn,
  expectParts,
  expectTiling,
  expectTopsOnLowest,
  hasTopsThatDifferAcross,
  type Surface,
  wallOf,
} from './roof-gable-wall-parts-test-support'
import { nodesOf } from './nodes-of'
import { roofKind } from './roof-kind'
import { roofSceneNode, type RoofSceneNode } from './roof-scene-node'
import { createSceneGraphDeriver } from './scene-graph-deriver'

function floorWith(walls: Wall[] = [], elevation = 0) {
  return createFloor('Ground', { id: 'f1', elevation, defaultCeilingHeight: 2700, walls })
}

function nodeOf(building: Pick<Project, 'floors'>, roofId: string): RoofSceneNode {
  const empty = createEmptyProject({
    name: 'House',
    units: 'metric',
    period: 'victorian',
    appVersion: '0.1.0',
  })
  const graph = createSceneGraphDeriver()({ ...empty, ...building })
  const node = nodesOf(graph, roofKind).find((candidate) => candidate.roofId === roofId)
  if (node === undefined) throw new Error(`no roof node ${roofId}`)
  return node
}

/** The four corners of a part that runs the whole strip between two plan places along x or y. */
function strip([x0, x1]: [number, number], [y0, y1]: [number, number], top: Surface): CornerRow[] {
  return [x0, x1].flatMap((x) => [y0, y1].map((y): CornerRow => [x, y, 2700, top({ x, y })]))
}

describe('the gable wall of a shed roof', () => {
  const shed = sampleRoof(SHED_KINDS)
  const slope: Surface = ({ y }) => 2700 + 0.5 * y

  it.each([0, 3000])('cuts the high side to the slope, on a floor at %i mm', (elevation) => {
    const north = wallOf(roofSceneNode(shed, floorWith([], elevation)), 'north')

    expectParts(north, [strip([0, 10000], [5943, 6057], slope)])
    expectTiling(north, 10000 * 114)
  })

  it.each<[string, [number, number]]>([
    ['east', [9943, 10057]],
    ['west', [-57, 57]],
  ])('keeps the top of the %s side level across the thickness', (edgeId, xs) => {
    const wall = wallOf(roofSceneNode(shed, floorWith()), edgeId)

    expectParts(wall, [strip(xs, [0, 6000], slope)])
    expectTiling(wall, 6000 * 114)
  })

  it('cuts the high side over a house wall whose outer face is on the edge', () => {
    const houseWall = createWall({ x: 0, y: 5885 }, { x: 10000, y: 5885 }, { thickness: 230 })

    const north = wallOf(roofSceneNode(shed, floorWith([houseWall])), 'north')

    expectParts(north, [strip([0, 10000], [5770, 6000], slope)])
    expectTiling(north, 10000 * 230)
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
})

describe('the gable wall of a gable roof whose eaves are not square to it', () => {
  const skewed = roofOfCorners('roof-skewed', [
    { point: { x: 0, y: 0 }, kind: 'eave' },
    { point: { x: 10000, y: 0 }, kind: 'gable' },
    { point: { x: 10000, y: 6000 }, kind: 'eave' },
    { point: { x: 0, y: 4000 }, kind: 'gable' },
  ])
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

/** The plate lines of the cross gable's eaves are x = 3000 and x = 7000; its pitch is 0.5. */
function crossPlanes(plate: number): Surface[] {
  return [({ x }) => plate + 0.5 * (x - 3000), ({ x }) => plate + 0.5 * (7000 - x)]
}

const GABLED_MAIN = sampleRoof(GABLE_KINDS)

const ENDS_ON_MAIN = [
  {
    name: 'level plates',
    building: oneStory([GABLED_MAIN, shortGableRoof()]),
    plate: 2700,
    mainAtZero: 2700,
    bottoms: { inside: [3171.5], outside: [3228.5] },
    areaMm2: 228000 - 57 * 57,
  },
  {
    name: 'its own plate higher',
    building: oneStory([GABLED_MAIN, { ...shortGableRoof(), plateHeight: 3000 }]),
    plate: 3000,
    mainAtZero: 2700,
    bottoms: { inside: [3171.5], outside: [3228.5] },
    areaMm2: 3200 * 114 - 57 * 57,
  },
  {
    name: 'its floor 300 mm higher',
    building: {
      floors: [
        sampleFloor('ground', 0, { roofs: [GABLED_MAIN] }),
        sampleFloor('upper', 300, { roofs: [shortGableRoof()] }),
      ],
    },
    plate: 2700,
    mainAtZero: 2400,
    bottoms: { inside: [2871.5], outside: [2928.5] },
    areaMm2: 3200 * 114 - 57 * 57,
  },
]

describe.each(ENDS_ON_MAIN)('a gable wall that ends on another roof, $name', (given) => {
  const north = () => wallOf(nodeOf(given.building, 'roof-gable'), 'north')

  it('stands on the other roof at each face, and reaches its own roof', () => {
    const wall = north()

    expect(bottomsByFace(wall)).toEqual(given.bottoms)
    expectBottomsOn(wall, ({ y }) => given.mainAtZero + 0.5 * y)
    expectTopsOnLowest(wall, crossPlanes(given.plate))
  })

  it('has no ground where its own roof is under the other roof', () => {
    expectTiling(north(), given.areaMm2)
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
