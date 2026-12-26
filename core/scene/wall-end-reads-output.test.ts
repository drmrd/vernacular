import { describe, expect, it } from 'vitest'
import { pathEnd, pathStart } from '../geometry/wall-path'
import { createFloor, createOpening, createWall } from '../model/factories'
import type { Floor, Point, Wall } from '../model/types'
import { exteriorWalls, type ExteriorWall } from './exterior-walls'
import { entranceOf } from './front-direction'
import { box, openingOn, point, wall, wallsOf } from './front-direction-test-support'
import { junctionFadeGroups } from './junction-fade'
import {
  deriveOpeningNodesForFloor,
  deriveRoomNodesForFloor,
  deriveWallNode,
  type FurnitureSceneNode,
  type OpeningSceneNode,
  type WallSceneNode,
} from './scene-graph'
import { wallSegmentsForWalk, type WallSegment } from './walk-collision'
import { withAttachedFurniture } from './wall-attached-furniture'
import { wallGraphOfNodes } from './wall-node-test-support'
import { distanceAlongWall, wallStretches } from './wall-room-sides'
import { sceneNode } from './scene-node-test-support'

const THICKNESS = 200

function wallBetween(id: string, start: Point, end: Point): Wall {
  return createWall(start, end, { id, thickness: THICKNESS })
}

/**
 * A 5000 x 2500 room turned onto a 3-4-5 slope, away from the origin, so both coordinates of every
 * wall axis count. The long wall runs on 5000 past the room, which makes a branch where the side
 * wall meets it, and a wall of no length lies on it.
 */
function slopedFloor(longWall: readonly [Point, Point]): Floor {
  const walls = [
    wallBetween('long', ...longWall),
    wallBetween('side', point(4000, 6000), point(2000, 7500)),
    wallBetween('back', point(2000, 7500), point(-1000, 3500)),
    wallBetween('left', point(-1000, 3500), point(1000, 2000)),
    wallBetween('nil', point(2800, 4400), point(2800, 4400)),
  ]
  const openings = [
    createOpening({ id: 'door', type: 'single-swing-door', hostWallId: 'long', position: 2000 }),
    createOpening({ id: 'window', type: 'double-hung-window', hostWallId: 'long', position: 7000 }),
  ]
  return { ...createFloor('Ground', { id: 'ground', walls }), openings }
}

const LONG_START = point(1000, 2000)
const LONG_END = point(7000, 10000)

function slopedScene(longWall: readonly [Point, Point] = [LONG_START, LONG_END]) {
  const floor = slopedFloor(longWall)
  const rooms = deriveRoomNodesForFloor(floor)
  const walls = floor.walls.map((each) => deriveWallNode(floor, each))
  const openings = deriveOpeningNodesForFloor(floor, rooms)
  const long = walls[0] as WallSceneNode
  const nil = walls[walls.length - 1] as WallSceneNode
  return { walls, rooms, openings, long, nil }
}

function run(
  wallId: string,
  [fromMm, toMm]: readonly [number, number],
  faces: Pick<ExteriorWall, 'line' | 'outwardNormal'>,
): ExteriorWall {
  return { wallId: `wall:${wallId}`, fromMm, toMm, ...faces, openingIds: [] }
}

const between = (from: Point, to: Point): ExteriorWall['line'] => ({ from, to })
/** Where the room's side wall meets the long wall, 5000 along it from either end. */
const BRANCH = point(4000, 6000)

describe('wall nodes and room sides on a sloped plan', () => {
  it('copies both ends of a sloped wall and of a wall of no length onto their scene nodes', () => {
    const { long, nil } = slopedScene()

    expect([pathStart(long.path), pathEnd(long.path)]).toStrictEqual([LONG_START, LONG_END])
    expect([pathStart(nil.path), pathEnd(nil.path)]).toStrictEqual([
      point(2800, 4400),
      point(2800, 4400),
    ])
  })

  it('cuts each wall into stretches measured from its start, and a wall of no length into none', () => {
    const { walls, rooms } = slopedScene()
    const inside = (toMm: number) => ({ fromMm: 0, toMm, sides: 'positive' })

    expect(walls.map((each) => wallStretches(each, rooms))).toStrictEqual([
      [inside(5000), { fromMm: 5000, toMm: 10000, sides: 'neither' }],
      [inside(2500)],
      [inside(5000)],
      [inside(2500)],
      [],
    ])
  })

  it('measures a point off a sloped wall by its foot on the wall line', () => {
    const { long } = slopedScene()

    expect(distanceAlongWall(long, point(3200, 6600))).toBe(5000)
  })
})

describe('exterior runs and junction fade on a sloped plan', () => {
  it('points each run away from its room and gives it only the openings centered on it', () => {
    const { walls, rooms, openings } = slopedScene()

    expect(exteriorWalls(walls, rooms, openings)).toStrictEqual([
      {
        ...run('long', [0, 5000], {
          line: between(LONG_START, BRANCH),
          outwardNormal: point(0.8, -0.6),
        }),
        openingIds: ['opening:door'],
      },
      run('side', [0, 2500], {
        line: between(BRANCH, point(2000, 7500)),
        outwardNormal: point(0.6, 0.8),
      }),
      run('back', [0, 5000], {
        line: between(point(2000, 7500), point(-1000, 3500)),
        outwardNormal: point(-0.8, 0.6),
      }),
      run('left', [0, 2500], {
        line: between(point(-1000, 3500), LONG_START),
        outwardNormal: point(-0.6, -0.8),
      }),
    ])
  })

  it('measures the run and its openings from the new start of a reversed wall', () => {
    const { walls, rooms, openings } = slopedScene([LONG_END, LONG_START])
    // The openings keep their positions from the start, so they swap ends with the wall.
    expect(exteriorWalls(walls, rooms, openings)[0]).toStrictEqual({
      ...run('long', [5000, 10000], {
        line: between(BRANCH, LONG_START),
        outwardNormal: point(0.8, -0.6),
      }),
      openingIds: ['opening:window'],
    })
  })

  it('tracks the run beside the room and the side wall where the long wall branches', () => {
    const { walls, rooms, openings } = slopedScene()

    expect(junctionFadeGroups(wallGraphOfNodes(walls), walls, rooms, openings)).toStrictEqual([
      {
        edgeIndexes: [0, 1, 2],
        exteriorWallIds: ['wall:long', 'wall:side'],
        exteriorRunIndexes: [0, 1],
        fillHoldsUnconditionally: true,
      },
    ])
  })
})

/** Which ends of a segment are cut flat at a jamb. */
type CutEnds = Partial<Record<'squareStart' | 'squareEnd', true>>

function segment(from: [number, number], to: [number, number], cut: CutEnds = {}): WallSegment {
  return {
    start: { x: from[0], z: from[1] },
    end: { x: to[0], z: to[1] },
    thickness: THICKNESS,
    ...cut,
  }
}

/** A passable 1000 wide opening centered `alongMm` from the start of the sloped long wall. */
function gapAt(host: OpeningSceneNode, alongMm: number): OpeningSceneNode {
  const center = point(1000 + alongMm * 0.6, 2000 + alongMm * 0.8)
  return { ...host, id: `opening:at-${alongMm}`, center, width: 1000 }
}

function walkPast(target: WallSceneNode, gaps: OpeningSceneNode[]): WallSegment[] {
  return wallSegmentsForWalk([target], gaps, new Set(gaps.map((gap) => gap.id)))
}

describe('walk segments on a sloped plan', () => {
  const { long, openings } = slopedScene()
  const door = openings[0] as OpeningSceneNode
  const whole: [number, number] = [7000, -10000]

  it.each([
    ['at the start', [500], [segment([1600, -2800], whole, { squareStart: true })]],
    ['at the end', [9500], [segment([1000, -2000], [6400, -9200], { squareEnd: true })]],
    [
      'overlapping',
      [2000, 2500],
      [
        segment([1000, -2000], [1900, -3200], { squareEnd: true }),
        segment([2800, -4400], whole, { squareStart: true }),
      ],
    ],
  ])('cuts the exact solid stretches around gaps %s', (_where, positions, expected) => {
    const gaps = positions.map((alongMm) => gapAt(door, alongMm))

    expect(walkPast(long, gaps)).toStrictEqual(expected)
  })

  it('keeps a wall of no length as one point segment, even under a passable opening', () => {
    const { nil } = slopedScene()
    const gap = { ...door, center: pathStart(nil.path), hostWallId: 'nil' }

    expect(walkPast(nil, [gap])).toStrictEqual([segment([2800, -4400], [2800, -4400])])
  })
})

/** A 400 square piece, its middle `alongMm` along the long wall and its near face `gapMm` outside. */
function pieceBeside(id: string, alongMm: number, gapMm: number): FurnitureSceneNode {
  const corner = (along: number, out: number): Point =>
    point(1000 + along * 0.6 + out * 0.8, 2000 + along * 0.8 - out * 0.6)
  return sceneNode<FurnitureSceneNode>({
    id: `furniture:${id}`,
    kind: 'furniture',
    floorId: 'ground',
    footprintCorners: [
      corner(alongMm - 200, gapMm),
      corner(alongMm + 200, gapMm),
      corner(alongMm + 200, gapMm + 400),
      corner(alongMm - 200, gapMm + 400),
    ],
    elevationZ: 0,
    height: 750,
    assetRef: { scope: 'project', contentHash: 'abc123' },
  })
}

describe('furniture attached to runs of a sloped wall', () => {
  it.each([
    {
      name: 'first',
      span: [0, 5000],
      line: between(LONG_START, BRANCH),
      places: [1000, 5300, 5450],
      attached: ['furniture:1000', 'furniture:5300'],
    },
    {
      name: 'second',
      span: [5000, 10000],
      line: between(BRANCH, LONG_END),
      places: [4550, 4700, 8000],
      attached: ['furniture:4700', 'furniture:8000'],
    },
  ] as const)('bounds the $name run at its own ends', ({ span, line, places, attached }) => {
    const { walls } = slopedScene()
    const pieces = places.map((alongMm) => pieceBeside(String(alongMm), alongMm, 150))
    const runs = [run('long', span, { line, outwardNormal: point(0.8, -0.6) })]

    expect(withAttachedFurniture(runs, walls, pieces)[0]?.furnitureIds).toStrictEqual(attached)
  })
})

describe('the front of a marked interior door', () => {
  const westRoom = box({ name: 'a', floorId: 'ground', min: point(0, 0), max: point(4000, 4000) })
  const eastRoom = box({
    name: 'b',
    floorId: 'ground',
    min: point(4000, 0),
    max: point(8000, 4000),
  })
  const door = { ...openingOn(westRoom.east, { id: 'inner' }), entrance: true as const }

  function stray(id: string, x: number, floorId = 'ground'): WallSceneNode {
    return wall(id, floorId, [point(x, 2000), point(x, 2000)])
  }

  function frontWith(extra: WallSceneNode[]) {
    const walls = [...wallsOf(westRoom, eastRoom), ...extra]
    return entranceOf({ walls, rooms: [westRoom.room, eastRoom.room], openings: [door] }).front
  }

  // The door stands at x = 4000. Three strays at x = 8000 pull the average of the wall ends east of
  // it, while the middle of their bounds stays west of it.
  it('faces away from the middle of the wall bounds, not from the average wall end', () => {
    const strays = [stray('w', -1000), ...['e1', 'e2', 'e3'].map((id) => stray(id, 8000))]

    expect(frontWith(strays)).toStrictEqual({ x: 1, y: -0 })
  })

  it('counts a wall of no length on its floor in the bounds', () => {
    expect(frontWith([stray('far', 20000)])).toStrictEqual({ x: -1, y: 0 })
  })

  it('ignores the walls of another floor', () => {
    expect(frontWith([stray('far', 20000, 'upper')])).toStrictEqual({ x: 1, y: -0 })
  })
})
