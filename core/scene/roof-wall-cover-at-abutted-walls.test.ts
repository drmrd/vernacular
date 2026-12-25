import { describe, expect, it } from 'vitest'
import { createFloor, createWall } from '../model/factories'
import type { Roof, RoofEdgeKind } from '../model/roof'
import type { Point, Project, Wall } from '../model/types'
import {
  exampleBuildingWalls,
  wrapAroundPorch,
} from '../porch/porch-inside-corner-samples-test-support'
import { SAMPLE_PORCH_CONTEXT, samplePorch } from '../porch/porch-samples-test-support'
import { createRoof } from '../roof/create-roof'
import { roofOfCorners, sampleFloor } from '../roof/joined-roof-samples-test-support'
import { gutteredHipRoof } from '../roof/roof-gutter-samples-test-support'
import { SAMPLE_OVERHANG_MM } from '../roof/roof-samples-test-support'
import { nodesOf } from './nodes-of'
import {
  porchNodeOfId,
  porchNodesTwice,
  projectOf,
  roofNodeOfId,
  roofNodesTwice,
} from './porch-reuse-test-support'
import { porchSceneNode } from './porch-scene-node'
import { roofKind } from './roof-kind'
import { roofSceneNode, type RoofSceneNode } from './roof-scene-node'
import {
  coverOf,
  drawnRoofing,
  heightsOver,
  keysOf,
  type Cover,
} from './roof-wall-cover-test-support'
import { deriveSceneGraph } from './scene-graph'

const WIDTH_MM = 6000
const DEPTH_MM = 2000
const WALL_THICKNESS_MM = 200
const STORY_MM = 3000

type AbuttingSide = 'north' | 'south'

/** A lean-to 6 m by 2 m, gabled at its ends, with its one eave opposite the abutting side. */
function leanTo(abutting: AbuttingSide): Roof {
  const south: RoofEdgeKind = abutting === 'south' ? 'abutting' : 'eave'
  const north: RoofEdgeKind = abutting === 'north' ? 'abutting' : 'eave'
  return createRoof({
    id: 'lean-to',
    edges: [
      { id: 'south', start: { x: 0, y: 0 }, kind: south },
      { id: 'east', start: { x: WIDTH_MM, y: 0 }, kind: 'gable' },
      { id: 'north', start: { x: WIDTH_MM, y: DEPTH_MM }, kind: north },
      { id: 'west', start: { x: 0, y: DEPTH_MM }, kind: 'gable' },
    ],
    pitch: 0.5,
    overhang: 0,
    rakeOverhang: 0,
    plateHeight: 2400,
  })
}

function wall(from: Point, to: Point, thickness = WALL_THICKNESS_MM): Wall {
  return createWall(from, to, { id: `${from.x},${from.y} to ${to.x},${to.y}`, thickness })
}

/** A wall along the whole 6 m, with its center line on the given y. */
function wallAlong(y: number, thickness = WALL_THICKNESS_MM): Wall {
  return wall({ x: 0, y }, { x: WIDTH_MM, y }, thickness)
}

function floorWith(walls: Wall[]) {
  return createFloor('Ground', { id: 'ground', walls })
}

function roofBeside(roof: Roof, walls: Wall[]): RoofSceneNode {
  return roofSceneNode(roof, floorWith(walls))
}

function porchRoofBeside(porch: ReturnType<typeof samplePorch>, walls: Wall[]): Cover {
  const { gradeElevation } = SAMPLE_PORCH_CONTEXT
  return coverOf(porchSceneNode(porch, { floor: floorWith(walls), gradeElevation }).roof)
}

function withWalls(project: Project, walls: Wall[]): Project {
  return { ...project, floors: project.floors.map((floor) => ({ ...floor, walls })) }
}

/** The least and greatest y that any piece reaches. */
function reachOf(cover: Cover): [number, number] {
  const ys = cover.flatMap((piece) => piece.map((corner) => corner.y))
  return [Math.min(...ys), Math.max(...ys)]
}

function expectUncovered(cover: Cover, points: Point[]): void {
  expect(points.map((point) => heightsOver(cover, point))).toEqual(points.map(() => []))
}

function expectCovered(cover: Cover, points: Point[]): void {
  expect(points.filter((point) => heightsOver(cover, point).length === 0)).toEqual([])
}

describe('the wall cover of a roof that ends against a wall', () => {
  it.each([
    ['north', 2100],
    ['south', -100],
  ] as const)('is unchanged with its %s edge on the face of the wall', (side, centerY) => {
    const node = roofBeside(leanTo(side), [wallAlong(centerY)])

    expect(keysOf(coverOf(node))).toEqual(keysOf(coverOf(roofBeside(leanTo(side), []))))
  })

  it('is unchanged over a porch whose attached edges lie on outer wall faces', () => {
    const porch = wrapAroundPorch()

    const cover = porchRoofBeside(porch, exampleBuildingWalls())

    expect(keysOf(cover)).toEqual(keysOf(porchRoofBeside(porch, [])))
  })

  it.each([
    { where: 'centered on the north edge', side: 'north', y: DEPTH_MM, reach: [0, 1900] },
    { where: 'off center on the north edge', side: 'north', y: 2060, reach: [0, 1960] },
    { where: 'centered on the south edge', side: 'south', y: 0, reach: [100, 2000] },
  ] as const)('stops at the near face of a wall $where', ({ side, y, reach }) => {
    const node = roofBeside(leanTo(side), [wallAlong(y)])

    expect(reachOf(coverOf(node))).toEqual(reach)
    expect(reachOf(drawnRoofing(node))).toEqual([0, DEPTH_MM])
  })

  it('stops at the same face of a wall drawn the other way', () => {
    const westward = wall({ x: WIDTH_MM, y: 0 }, { x: 0, y: 0 })

    const node = roofBeside(leanTo('south'), [westward])

    expect(reachOf(coverOf(node))).toEqual([100, DEPTH_MM])
  })

  it('keeps the heights of the roof up to the face of the wall', () => {
    const cover = coverOf(roofBeside(leanTo('north'), [wallAlong(DEPTH_MM)]))

    expect(heightsOver(cover, { x: 3100, y: 1950 })).toEqual([])
    expect(heightsOver(cover, { x: 3100, y: 1850 })).toEqual([3325])
  })

  it('cuts a box gutter trough back at the wall along with the roofing', () => {
    const hip = gutteredHipRoof()
    const outline = hip.outline.map(({ gutter, ...edge }) =>
      edge.id === 'north' ? { ...edge, kind: 'abutting' as const } : { ...edge, gutter },
    )
    const northWall = wall({ x: 0, y: 8000 }, { x: 10000, y: 8000 })

    const cover = coverOf(roofBeside({ ...hip, outline } as Roof, [northWall]))

    expect(heightsOver(cover, { x: 10300, y: 7950 })).toEqual([])
    expect(heightsOver(cover, { x: 10300, y: 7850 })).toEqual([2675])
  })

  it('leaves a porch roof off the end of a neighbor wall at a wrap-around corner', () => {
    const walls = [
      wall({ x: 0, y: 0 }, { x: 10000, y: 0 }),
      wall({ x: 0, y: 6000 }, { x: 0, y: 0 }),
    ]

    const cover = porchRoofBeside(wrapAroundPorch(), walls)

    expectUncovered(cover, [
      { x: -60, y: -30 },
      { x: 40, y: -50 },
      { x: -50, y: 40 },
      { x: 4000, y: -50 },
      { x: -50, y: 3000 },
    ])
    expectCovered(cover, [
      { x: 4000, y: -150 },
      { x: -150, y: 3000 },
      { x: -1200, y: -900 },
    ])
  })

  it('keeps a bay roof eave out of the house walls beside the bay', () => {
    const bay = roofOfCorners(
      'roof-bay',
      [
        { point: { x: 0, y: 0 }, kind: 'eave' },
        { point: { x: 900, y: -900 }, kind: 'eave' },
        { point: { x: 2100, y: -900 }, kind: 'eave' },
        { point: { x: 3000, y: 0 }, kind: 'abutting' },
      ],
      SAMPLE_OVERHANG_MM,
    )
    const beside = [
      wall({ x: -3000, y: 0 }, { x: 0, y: 0 }),
      wall({ x: 3000, y: 0 }, { x: 6000, y: 0 }),
    ]

    const cover = coverOf(roofBeside(bay, beside))

    expect(reachOf(cover)[1]).toBe(-100)
    expectUncovered(cover, [
      { x: -300, y: -50 },
      { x: 1500, y: -50 },
      { x: 3300, y: -50 },
    ])
    expectCovered(cover, [
      { x: -300, y: -150 },
      { x: 3300, y: -150 },
    ])
  })
})

describe('the walls that do not cut back the wall cover of a roof', () => {
  it.each([
    ['one that crosses the abutting edge', [wall({ x: 3000, y: 1000 }, { x: 3000, y: 3000 })]],
    ['one at a slant to the abutting edge', [wall({ x: 0, y: 1800 }, { x: WIDTH_MM, y: 2200 })]],
    ['a parallel one clear of the edge line', [wallAlong(1500)]],
    [
      'one on the edge line past the end of the roof',
      [wall({ x: 7000, y: DEPTH_MM }, { x: 9000, y: DEPTH_MM })],
    ],
    [
      'those under its eave and gable edges',
      [
        wallAlong(0),
        wall({ x: 0, y: 0 }, { x: 0, y: DEPTH_MM }),
        wall({ x: WIDTH_MM, y: 0 }, { x: WIDTH_MM, y: DEPTH_MM }),
      ],
    ],
  ])('include %s', (_, walls) => {
    const node = roofBeside(leanTo('north'), walls)

    expect(keysOf(coverOf(node))).toEqual(keysOf(coverOf(roofBeside(leanTo('north'), []))))
  })

  it('include the walls of the stories below and above the host floor', () => {
    const thicker = [wallAlong(DEPTH_MM, 300)]
    const floors = [
      { ...sampleFloor('below', 0), walls: thicker },
      {
        ...sampleFloor('host', STORY_MM, { roofs: [leanTo('north')] }),
        walls: [wallAlong(DEPTH_MM)],
      },
      { ...sampleFloor('above', 2 * STORY_MM), walls: thicker },
    ]

    const [node] = nodesOf(deriveSceneGraph({ ...projectOf([], []), floors }), roofKind)

    expect(reachOf(coverOf(node))).toEqual([0, 1900])
  })
})

/** A change to the abutted wall, and how far short of the edge line the cover then ends. */
const WALL_CHANGES = [
  { change: 'gets thicker', offset: 0, thickness: 300, short: 150 },
  { change: 'moves toward the roof', offset: -50, thickness: 200, short: 150 },
  { change: 'moves clear of the edge line', offset: 500, thickness: 200, short: 0 },
]

describe('a cached node after the wall its roof ends against changes', () => {
  it.each(WALL_CHANGES)('is a new roof node when the wall $change', (after) => {
    const base = projectOf([leanTo('north')], [])
    const changed = wallAlong(DEPTH_MM + after.offset, after.thickness)

    const nodes = roofNodesTwice(withWalls(base, [wallAlong(DEPTH_MM)]), withWalls(base, [changed]))
    const first = roofNodeOfId(nodes.before, 'lean-to')
    const second = roofNodeOfId(nodes.after, 'lean-to')

    expect(reachOf(coverOf(first))[1]).toBe(DEPTH_MM - 100)
    expect(second).not.toBe(first)
    expect(reachOf(coverOf(second))[1]).toBe(DEPTH_MM - after.short)
  })

  it.each(WALL_CHANGES)('is a new porch node when the wall $change', (after) => {
    const porch = samplePorch()
    const edgeY = 2400
    const base = projectOf([], [porch])

    const nodes = porchNodesTwice(
      withWalls(base, [wallAlong(edgeY)]),
      withWalls(base, [wallAlong(edgeY + after.offset, after.thickness)]),
    )
    const first = porchNodeOfId(nodes.before, porch.id)
    const second = porchNodeOfId(nodes.after, porch.id)

    expect(reachOf(coverOf(first.roof))[1]).toBe(edgeY - 100)
    expect(second).not.toBe(first)
    expect(reachOf(coverOf(second.roof))[1]).toBe(edgeY - after.short)
  })
})
