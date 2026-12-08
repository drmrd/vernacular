import { describe, expect, it } from 'vitest'
import { linePath } from '../geometry/wall-path'
import { createEmptyProject, createFloor, createWall } from '../model/factories'
import { surfaceKey } from '../model/paint'
import type { Floor, Point, Project } from '../model/types'
import {
  deriveSceneGraph,
  type RoomSceneNode,
  type SceneGraph,
  type WallSceneNode,
} from './scene-graph'
import { emptySceneGraph } from './scene-graph-test-fixtures'
import { exteriorFaceSide, surfaceRefsByRole } from './surface-roles'
import { centeredPartitionFloor, longNorthWallFloor } from './wall-runs-test-fixtures'
import { sceneNode } from './scene-node-test-support'

const SIDE_MM = 4000

function point(x: number, y: number): Point {
  return { x, y }
}

function graphOf(...floors: Floor[]): SceneGraph {
  const project: Project = createEmptyProject({
    name: 'House',
    units: 'metric',
    period: 'victorian',
    appVersion: '0.1.0',
  })
  project.floors = floors
  return deriveSceneGraph(project)
}

/** A closed square room whose four walls are drawn through `corners` in order. */
function squareRoom(corners: Point[]): Floor {
  const walls = corners.map((start, index) =>
    createWall(start, corners[(index + 1) % corners.length] ?? start, { id: `wall-${index}` }),
  )
  return createFloor('Ground', { id: 'g', walls })
}

const COUNTER_CLOCKWISE = [
  point(0, 0),
  point(SIDE_MM, 0),
  point(SIDE_MM, SIDE_MM),
  point(0, SIDE_MM),
]
const CLOCKWISE = [point(0, 0), point(0, SIDE_MM), point(SIDE_MM, SIDE_MM), point(SIDE_MM, 0)]

function keys(refs: Parameters<typeof surfaceKey>[0][]): string[] {
  return refs.map(surfaceKey).sort()
}

function faceKeys(wallIds: string[], side: 'left' | 'right'): string[] {
  return wallIds.map((wallId) => `wall-face:${wallId}:${side}`).sort()
}

const SQUARE_WALL_IDS = ['wall-0', 'wall-1', 'wall-2', 'wall-3']

describe('surfaceRefsByRole', () => {
  it('a counter-clockwise room has its exterior on the right of each wall', () => {
    const roles = surfaceRefsByRole(graphOf(squareRoom(COUNTER_CLOCKWISE)))

    expect(keys(roles.exterior)).toEqual(faceKeys(SQUARE_WALL_IDS, 'right'))
    expect(keys(roles.interior)).toEqual(faceKeys(SQUARE_WALL_IDS, 'left'))
  })

  it('a clockwise room has its exterior on the left', () => {
    const roles = surfaceRefsByRole(graphOf(squareRoom(CLOCKWISE)))

    expect(keys(roles.exterior)).toEqual(faceKeys(SQUARE_WALL_IDS, 'left'))
    expect(keys(roles.interior)).toEqual(faceKeys(SQUARE_WALL_IDS, 'right'))
  })

  it('both faces of a partition between two rooms are interior', () => {
    const roles = surfaceRefsByRole(graphOf(centeredPartitionFloor()))

    expect(keys(roles.interior)).toEqual(
      expect.arrayContaining(
        faceKeys(['partition'], 'left').concat(faceKeys(['partition'], 'right')),
      ),
    )
    expect(keys(roles.exterior)).not.toContain('wall-face:partition:left')
    expect(keys(roles.exterior)).not.toContain('wall-face:partition:right')
  })

  it('a wall that is exterior along any run counts its whole outward face as exterior', () => {
    // The north wall runs on to 10000 past the 4000 wide room, so it is exterior along only a run.
    const roles = surfaceRefsByRole(graphOf(longNorthWallFloor()))

    expect(keys(roles.exterior)).toContain('wall-face:long-north:left')
    expect(keys(roles.interior)).toContain('wall-face:long-north:right')
    expect(keys(roles.interior)).not.toContain('wall-face:long-north:left')
  })

  it('each story gives one floor and one ceiling surface', () => {
    const roles = surfaceRefsByRole(
      graphOf(createFloor('Ground', { id: 'a' }), createFloor('Upper', { id: 'b' })),
    )

    expect(keys(roles.floor)).toEqual(['floor:a', 'floor:b'])
    expect(keys(roles.ceiling)).toEqual(['ceiling:a', 'ceiling:b'])
  })

  it('an empty graph gives four empty lists', () => {
    expect(surfaceRefsByRole(emptySceneGraph())).toEqual({
      exterior: [],
      interior: [],
      floor: [],
      ceiling: [],
    })
  })
})

describe('exteriorFaceSide', () => {
  const eastward: WallSceneNode = sceneNode<WallSceneNode>({
    id: 'wall:east',
    kind: 'wall',
    floorId: 'g',
    path: linePath(point(0, 0), point(SIDE_MM, 0)),
    thickness: 200,
  })

  it('is the right side when the outward normal points to the right of the drawn direction', () => {
    expect(exteriorFaceSide(eastward, point(0, -1))).toBe('right')
  })

  it('is the left side when the outward normal points to the left of the drawn direction', () => {
    expect(exteriorFaceSide(eastward, point(0, 1))).toBe('left')
  })
})

describe('surfaceRefsByRole for a wall with exterior runs on both sides', () => {
  const WALL_LENGTH = 8000
  const ROOM_DEPTH = 3000
  type Span = readonly [from: number, to: number]

  function roomOver(id: string, [fromX, toX]: Span, [fromY, toY]: Span) {
    const ring = [point(fromX, fromY), point(toX, fromY), point(toX, toY), point(fromX, toY)]
    const room: RoomSceneNode = sceneNode<RoomSceneNode>({
      id,
      kind: 'room',
      floorId: 'g',
      polygon: ring,
      clearPolygon: ring,
      area: 1,
    })
    return room
  }

  type Run = readonly [from: number, to: number, side: 'above' | 'below']

  /** One wall along y = 0, with a room above or below it over each run along its length. */
  function splitWallGraph(runs: readonly Run[], drawnEastward: boolean): SceneGraph {
    const west = point(0, 0)
    const east = point(WALL_LENGTH, 0)
    const [start, end] = drawnEastward ? [west, east] : [east, west]
    const wall: WallSceneNode = sceneNode<WallSceneNode>({
      id: 'wall:split',
      kind: 'wall',
      floorId: 'g',
      path: linePath(start, end),
      thickness: 114,
    })
    const rooms = runs.map(([from, to, side], index) =>
      roomOver(`room:${index}`, [from, to], side === 'above' ? [0, ROOM_DEPTH] : [-ROOM_DEPTH, 0]),
    )
    return { ...emptySceneGraph(), walls: [wall], rooms }
  }

  const ABOVE_THEN_BELOW: readonly Run[] = [
    [0, 5000, 'above'],
    [5000, WALL_LENGTH, 'below'],
  ]

  it('a wall with exterior runs on both sides takes the side of its longer exterior length', () => {
    // The room above meets 0..5000, so the south face is exterior there; the north face only 3000.
    const roles = surfaceRefsByRole(splitWallGraph(ABOVE_THEN_BELOW, true))

    expect(roles.exterior).toEqual([{ kind: 'wall-face', wallId: 'split', side: 'right' }])
    expect(roles.interior).toEqual([{ kind: 'wall-face', wallId: 'split', side: 'left' }])
  })

  it('the exterior face of such a wall does not depend on the direction it was drawn', () => {
    // Drawn westward, the south face is the left face.
    const roles = surfaceRefsByRole(splitWallGraph(ABOVE_THEN_BELOW, false))

    expect(roles.exterior).toEqual([{ kind: 'wall-face', wallId: 'split', side: 'left' }])
    expect(roles.interior).toEqual([{ kind: 'wall-face', wallId: 'split', side: 'right' }])
  })

  it('a wall with equal exterior lengths on both sides is exterior on both faces', () => {
    const roles = surfaceRefsByRole(
      splitWallGraph(
        [
          [0, WALL_LENGTH / 2, 'above'],
          [WALL_LENGTH / 2, WALL_LENGTH, 'below'],
        ],
        true,
      ),
    )

    expect(keys(roles.exterior)).toEqual(
      faceKeys(['split'], 'left').concat(faceKeys(['split'], 'right')),
    )
    expect(roles.interior).toEqual([])
  })

  it('adds up the exterior runs on each side of a wall', () => {
    // Rooms above meet 2000 + 3000 = 5000 of the wall, the one below only 3000.
    const roles = surfaceRefsByRole(
      splitWallGraph(
        [
          [0, 2000, 'above'],
          [2000, 5000, 'below'],
          [5000, WALL_LENGTH, 'above'],
        ],
        true,
      ),
    )

    expect(roles.exterior).toEqual([{ kind: 'wall-face', wallId: 'split', side: 'right' }])
    expect(roles.interior).toEqual([{ kind: 'wall-face', wallId: 'split', side: 'left' }])
  })

  it('a side longer by clearly more than the tolerance is exterior alone', () => {
    // The rooms above meet 0.01 mm more of the wall than the room below: ten times the tie
    // tolerance, yet far above floating-point noise.
    const roles = surfaceRefsByRole(
      splitWallGraph(
        [
          [0, 4000.005, 'above'],
          [4000.005, WALL_LENGTH, 'below'],
        ],
        true,
      ),
    )

    expect(roles.exterior).toEqual([{ kind: 'wall-face', wallId: 'split', side: 'right' }])
    expect(roles.interior).toEqual([{ kind: 'wall-face', wallId: 'split', side: 'left' }])
  })
})

describe('surfaceRefsByRole for a diagonal wall with equal exterior lengths on both sides', () => {
  const START = point(0, 0)
  // Chosen so the two per-side sums differ by a few ulps under exact comparison; a rounder end
  // could make them equal and let the old exact comparison pass this test.
  const END = point(1000, -4788)
  const MIDPOINT = point(500, -2394)
  const ROOM_DEPTH = 3000

  function roomBesideWall(
    id: string,
    [from, to]: readonly [Point, Point],
    side: 'left' | 'right',
  ): RoomSceneNode {
    const length = Math.hypot(to.x - from.x, to.y - from.y)
    const leftNormal = point(-(to.y - from.y) / length, (to.x - from.x) / length)
    const sign = side === 'left' ? 1 : -1
    const offset = (p: Point) =>
      point(p.x + sign * ROOM_DEPTH * leftNormal.x, p.y + sign * ROOM_DEPTH * leftNormal.y)
    const ring = [from, to, offset(to), offset(from)]
    const counterClockwise = side === 'left'
    const polygon = counterClockwise ? ring : ring.reverse()
    return sceneNode<RoomSceneNode>({
      id,
      kind: 'room',
      floorId: 'g',
      polygon,
      clearPolygon: polygon,
      area: 1,
    })
  }

  function diagonalWallGraph(drawnFromStart: boolean): SceneGraph {
    const [start, end] = drawnFromStart ? [START, END] : [END, START]
    const wall: WallSceneNode = sceneNode<WallSceneNode>({
      id: 'wall:diagonal',
      kind: 'wall',
      floorId: 'g',
      path: linePath(start, end),
      thickness: 114,
    })
    const rooms = [
      roomBesideWall('room:first-half', [START, MIDPOINT], 'left'),
      roomBesideWall('room:second-half', [MIDPOINT, END], 'right'),
    ]
    return { ...emptySceneGraph(), walls: [wall], rooms }
  }

  it('makes both faces exterior whichever way the wall was drawn', () => {
    const bothFaces = faceKeys(['diagonal'], 'left').concat(faceKeys(['diagonal'], 'right'))

    for (const drawnFromStart of [true, false]) {
      const roles = surfaceRefsByRole(diagonalWallGraph(drawnFromStart))

      expect(keys(roles.exterior)).toEqual(bothFaces)
      expect(roles.interior).toEqual([])
    }
  })
})
