import { describe, expect, it } from 'vitest'

import {
  BUILTIN_ELEMENT_KINDS,
  effectiveWallThickness,
  linePath,
  type OpeningSceneNode,
  type Point,
  type RoomSceneNode,
  type SceneGraph,
  type WallSceneNode,
} from '../../core'
import { sceneGraph, sceneNode } from '../../core/scene/scene-node-test-support'

import { DEFAULT_HIT_TOLERANCE_MM } from './hit-test'
import { elementsCrossingRect } from './marquee'
import { placeOpeningTarget } from './place-opening'
import { planClickTarget } from './plan-click-target'
import type { PlanSelectables } from './plan-hit-test'

const THICK_MM = 600
const PARTITION_MM = 114

const at = (x: number, y: number): Point => ({ x, y })

function wall(
  id: string,
  [start, end]: [Point, Point],
  extra: Partial<WallSceneNode> = {},
): WallSceneNode {
  return sceneNode<WallSceneNode>({
    id: `wall:${id}`,
    kind: 'wall',
    floorId: 'g',
    path: linePath(start, end),
    thickness: THICK_MM,
    ...extra,
  })
}

const alongX = (extra?: Partial<WallSceneNode>): WallSceneNode =>
  wall('a', [at(0, 0), at(4000, 0)], extra)

/** A partition that its construction profile draws wider than its stored thickness. */
const masonry = alongX({ thickness: PARTITION_MM, constructionProfile: 'solid-masonry-stone' })
const MASONRY_HALF_MM = effectiveWallThickness(masonry) / 2

/** A room that reaches to both sides of the wall along the x axis. */
const room = sceneNode<RoomSceneNode>({
  id: 'room:r',
  kind: 'room',
  floorId: 'g',
  polygon: [at(-1000, -2000), at(5000, -2000), at(5000, 2000), at(-1000, 2000)],
  area: 0,
  clearPolygon: [at(-1000, -2000), at(5000, -2000), at(5000, 2000), at(-1000, 2000)],
})

const door = sceneNode<OpeningSceneNode>({
  id: 'opening:d',
  kind: 'opening',
  floorId: 'g',
  type: 'door.single-swing',
  center: at(2000, 0),
  along: at(1, 0),
  normal: at(0, 1),
  width: 813,
  height: 2032,
  sillHeight: 0,
  hostThickness: THICK_MM,
  orientation: { hinge: 'start', facing: 'positive' },
})

const selectablesOf = (graph: SceneGraph): PlanSelectables => ({
  graph,
  kinds: BUILTIN_ELEMENT_KINDS,
  hiddenNodeIds: new Set<string>(),
})

const clickedOn = (graph: SceneGraph, point: Point) =>
  planClickTarget(selectablesOf(graph), point, DEFAULT_HIT_TOLERANCE_MM)

const WALL_A = { kind: 'wall', id: 'a' }
const ROOM = { kind: 'room', id: 'r' }

describe('a click on a wall in a room', () => {
  const inRoom = sceneGraph({ walls: [alongX()], rooms: [room] })

  it.each([290, -290])('takes a 600 mm wall at %s mm from its centerline', (y) => {
    expect(clickedOn(inRoom, at(2000, y))).toEqual(WALL_A)
  })

  it.each([310, -310])('takes the room past the face, at %s mm', (y) => {
    expect(clickedOn(inRoom, at(2000, y))).toEqual(ROOM)
  })

  it('takes the outer band that a construction profile gives the wall', () => {
    const graph = sceneGraph({ walls: [masonry], rooms: [room] })

    expect(MASONRY_HALF_MM).toBeGreaterThan(DEFAULT_HIT_TOLERANCE_MM)
    expect(clickedOn(graph, at(2000, MASONRY_HALF_MM - 1))).toEqual(WALL_A)
    expect(clickedOn(graph, at(2000, MASONRY_HALF_MM + 1))).toEqual(ROOM)
  })

  it('takes a partition within the same distance of its centerline as a thin line', () => {
    const graph = sceneGraph({ walls: [alongX({ thickness: PARTITION_MM })], rooms: [room] })

    expect(clickedOn(graph, at(2000, 140))).toEqual(WALL_A)
    expect(clickedOn(graph, at(2000, 160))).toEqual(ROOM)
  })
})

describe('a click past the end of a thick wall', () => {
  it('takes the later wall on the outside of a corner', () => {
    const graph = sceneGraph({ walls: [alongX(), wall('b', [at(0, 0), at(0, 4000)])] })

    expect(clickedOn(graph, at(-250, -250))).toEqual({ kind: 'wall', id: 'b' })
  })

  it.each([
    { x: 4290, hit: WALL_A },
    { x: -290, hit: WALL_A },
    { x: 4310, hit: null },
    { x: -310, hit: null },
  ])('reaches half a thickness past a free end, at x = $x', ({ x, hit }) => {
    expect(clickedOn(sceneGraph({ walls: [alongX()] }), at(x, 0))).toEqual(hit)
  })
})

/** A second thick wall that goes on where the first one ends. */
const nextInLine = wall('b', [at(4000, 0), at(8000, 0)])

/** A partition across the start of the thick wall along the x axis. */
const partition = wall('p', [at(0, -3000), at(0, 3000)], { thickness: PARTITION_MM })

describe('a click on one wall where the end of another reaches', () => {
  it('takes the wall under the pointer over the next wall in line', () => {
    const graph = sceneGraph({ walls: [alongX(), nextInLine] })

    expect(clickedOn(graph, at(3800, 0))).toEqual(WALL_A)
  })
})

const WALL_P = { kind: 'wall', id: 'p' }

/** The thick wall along the x axis starts on the centerline of the partition. */
describe.each([
  { order: 'before', walls: [partition, alongX()] },
  { order: 'after', walls: [alongX(), partition] },
])('a partition drawn $order a thick wall that ends on it', ({ walls }) => {
  const graph = sceneGraph({ walls })

  it.each([-30, 0, 30])('takes a click at x = %s, where the thick wall starts', (x) => {
    expect(clickedOn(graph, at(x, 250))).toEqual(WALL_P)
  })

  it('takes an opening placed where the thick wall starts', () => {
    expect(placeOpeningTarget(graph, at(30, 250), DEFAULT_HIT_TOLERANCE_MM)).toEqual({
      floorId: 'g',
      hostWallId: 'p',
      position: 3250,
    })
  })
})

describe('a click on a thick wall that a later thick wall ends on', () => {
  it('takes the wall that goes on past the point, not the one that ends there', () => {
    const through = wall('p', [at(0, -3000), at(0, 3000)])
    const graph = sceneGraph({ walls: [through, alongX()] })

    expect(clickedOn(graph, at(30, 250))).toEqual(WALL_P)
  })
})

const longWall = wall('long', [at(-3000, 0), at(4000, 0)], { thickness: PARTITION_MM })
const shortWall = wall('short', [at(0, 100), at(1000, 100)], { thickness: PARTITION_MM })

/** The short wall holds the point; the long one is nearly as close and goes on much farther. */
describe.each([
  { order: 'before', walls: [shortWall, longWall] },
  { order: 'after', walls: [longWall, shortWall] },
])('a short wall drawn $order a long one beside it', ({ walls }) => {
  it('takes a click on the short wall', () => {
    const graph = sceneGraph({ walls })

    expect(clickedOn(graph, at(500, 90))).toEqual({ kind: 'wall', id: 'short' })
  })
})

describe('a door in a thick wall', () => {
  const graph = sceneGraph({ walls: [alongX()], openings: [door] })

  it.each([at(2000, 290), at(2000, -290), at(1600, 0), at(2400, 0)])(
    'wins over the wall at ($x, $y)',
    (point) => {
      expect(clickedOn(graph, point)).toEqual({ kind: 'opening', id: 'd' })
    },
  )

  it('leaves the outer band beside it to the wall', () => {
    expect(clickedOn(graph, at(2500, 290))).toEqual(WALL_A)
  })
})

describe('placing an opening on a thick wall', () => {
  it.each([290, -290])('takes the wall on its outer band, at %s mm', (y) => {
    const graph = sceneGraph({ walls: [alongX()] })

    expect(placeOpeningTarget(graph, at(2000, y), DEFAULT_HIT_TOLERANCE_MM)).toEqual({
      floorId: 'g',
      hostWallId: 'a',
      position: 2000,
    })
  })

  it('takes the wall under the pointer near its joint with the next wall in line', () => {
    const graph = sceneGraph({ walls: [alongX(), nextInLine] })

    expect(placeOpeningTarget(graph, at(3800, 0), DEFAULT_HIT_TOLERANCE_MM)).toEqual({
      floorId: 'g',
      hostWallId: 'a',
      position: 3800,
    })
  })
})

const crossed = (target: WallSceneNode, [min, max]: [Point, Point]) =>
  elementsCrossingRect(selectablesOf(sceneGraph({ walls: [target] })), { min, max })

const slanted = wall('a', [at(0, 0), at(4000, 4000)])

describe('a crossing selection rectangle and a thick wall', () => {
  it.each<[string, WallSceneNode, [Point, Point]]>([
    ['the outer band', alongX(), [at(1000, 200), at(1500, 280)]],
    ['the outer band of a slanted wall', slanted, [at(1815, 2165), at(1835, 2185)]],
    [
      'the band that a construction profile adds to a partition',
      masonry,
      [at(1000, MASONRY_HALF_MM - 20), at(1500, MASONRY_HALF_MM - 1)],
    ],
  ])('takes the wall over %s alone', (_name, target, corners) => {
    expect(crossed(target, corners)).toEqual([WALL_A])
  })

  it.each<[string, WallSceneNode, [Point, Point]]>([
    ['beside the body', alongX(), [at(1000, 310), at(1500, 380)]],
    ['beside a free end', alongX(), [at(4050, -50), at(4250, 50)]],
    ['in the box of a slanted wall only', slanted, [at(3000, 0), at(3500, 1000)]],
    [
      'just past the face that a construction profile gives the wall',
      masonry,
      [at(1000, MASONRY_HALF_MM + 1), at(1500, MASONRY_HALF_MM + 50)],
    ],
  ])('leaves the wall when it lies %s', (_name, target, corners) => {
    expect(crossed(target, corners)).toEqual([])
  })
})
