import { describe, expect, it } from 'vitest'
import {
  BUILTIN_ELEMENT_KINDS,
  linePath,
  type DimensionSceneNode,
  type ElementSceneNode,
  type Point,
  type RoomSceneNode,
  type WallSceneNode,
} from '../../core'
import { sceneGraph, sceneNode } from '../../core/scene/scene-node-test-support'
import type { PreviewSegment } from './draw-plan'
import { selectionGhostSegments } from './selection-entities'
import {
  moveSnapPoint,
  selectionGrabGhost,
  type MoveSnapScene,
  type SelectionGrabScene,
} from './selection-move-rules'
import {
  chair,
  ON_THE_UNDERLAY,
  ON_THE_WALL,
  porch,
  roof,
  SOUTH_EAVE_MIDPOINT,
  stack,
  stair,
  underlay,
  wall,
} from './selection-move-test-support'
import { DEFAULT_SNAP_PREFERENCES, setSnapEnabled } from './snap-preferences'

const NEAR_A_WALL_END: Point = { x: 5037, y: 1045 }
const WALL_END: Point = { x: 5030, y: 1040 }

function wallNode(): WallSceneNode {
  return sceneNode<WallSceneNode>({
    id: 'wall:a',
    kind: 'wall',
    floorId: 'g',
    path: linePath({ x: 1000, y: 1040 }, WALL_END),
    thickness: 114,
  })
}

function sceneOf(overrides: Partial<MoveSnapScene> = {}): MoveSnapScene {
  return {
    walls: [wallNode()],
    selectedIds: new Set<string>(),
    viewport: { scale: 1 },
    preferences: DEFAULT_SNAP_PREFERENCES,
    ...overrides,
  }
}

describe('the snap of a moved point', () => {
  it('snaps an off-grid point near the end of a wall that is not selected onto that end', () => {
    expect(moveSnapPoint(sceneOf(), NEAR_A_WALL_END)).toEqual(WALL_END)
  })

  it('does not snap to the end of a wall that is itself selected', () => {
    const scene = sceneOf({ selectedIds: new Set(['wall:a']) })

    expect(moveSnapPoint(scene, NEAR_A_WALL_END)).toEqual({ x: 5000, y: 1000 })
  })

  it('returns the point unchanged when snapping is off', () => {
    const scene = sceneOf({ preferences: setSnapEnabled(DEFAULT_SNAP_PREFERENCES, false) })

    expect(moveSnapPoint(scene, NEAR_A_WALL_END)).toEqual(NEAR_A_WALL_END)
  })
})

const BOX_SIDE_COUNT = 4

const dimension = sceneNode<DimensionSceneNode>({
  id: 'dimension:d',
  kind: 'dimension',
  floorId: 'g',
  start: { x: 0, y: 500 },
  end: { x: 4000, y: 500 },
  offset: 0,
  length: 4000,
})

const ROOM_OUTLINE = [
  { x: 0, y: 0 },
  { x: 4000, y: 0 },
  { x: 4000, y: 2000 },
  { x: 0, y: 2000 },
]

const room = sceneNode<RoomSceneNode>({
  id: 'room:r',
  kind: 'room',
  floorId: 'g',
  polygon: ROOM_OUTLINE,
  clearPolygon: ROOM_OUTLINE,
  area: 8,
})

type Graph = Parameters<typeof sceneGraph>[0]

function grabSceneOf(graph: Graph): SelectionGrabScene {
  return { graph: sceneGraph(graph), kinds: BUILTIN_ELEMENT_KINDS, hiddenNodeIds: new Set() }
}

function grab(graph: Graph, selected: readonly string[], world: Point) {
  return selectionGrabGhost(grabSceneOf(graph), new Set(selected), world)
}

function sideStarts(segments: readonly PreviewSegment[]): Point[] {
  return segments.map(({ start }) => start)
}

describe('the ghost of a press on a selection', () => {
  it('gives a selected chimney stack the four sides of its bounds, from the low corner', () => {
    const ghost = grab({ elements: { chimney: [stack] } }, ['chimney:stack'], { x: 2000, y: 2000 })

    expect(ghost).toHaveLength(BOX_SIDE_COUNT)
    expect(ghost![0]!.start).toEqual({ x: 1900, y: 1900 })
  })

  it.each<{ name: string; graph: Graph; selected: string; at: Point }>([
    {
      name: 'roof',
      graph: { elements: { roof: [roof] } },
      selected: roof.id,
      at: SOUTH_EAVE_MIDPOINT,
    },
    {
      name: 'porch',
      graph: { elements: { porch: [porch] } },
      selected: `porch:${porch.element.id}`,
      at: { x: 3000, y: 1200 },
    },
    {
      name: 'stair',
      graph: { stairs: [stair] },
      selected: stair.id,
      at: { x: 1500, y: 1500 },
    },
  ])('gives a selected $name the four sides of its bounds', ({ graph, selected, at }) => {
    expect(grab(graph, [selected], at)).toHaveLength(BOX_SIDE_COUNT)
  })

  it('gives a selection of rooms only no ghost, since a room cannot move', () => {
    expect(grab({ rooms: [room] }, [room.id], { x: 2000, y: 1000 })).toBeNull()
  })

  it.each([[[underlay.id]], [[]]])(
    'gives a press on an underlay no ghost when %j is selected',
    (selected) => {
      const ghost = grab({ underlays: [underlay] }, selected, ON_THE_UNDERLAY)

      expect(ghost).toBeNull()
    },
  )

  it('gives a selected wall and furniture piece the wall segment, then the sides of the piece', () => {
    const nodes: readonly ElementSceneNode[] = [wall, chair]
    const graph: Graph = { walls: [wall], furniture: [chair] }
    const wallSegments = selectionGhostSegments(sceneGraph(graph), new Set([wall.id]))

    const ghost = grab(
      graph,
      nodes.map(({ id }) => id),
      { x: 1200, y: 700 },
    )

    expect(ghost).toHaveLength(wallSegments.length + BOX_SIDE_COUNT)
    expect(ghost!.slice(0, wallSegments.length)).toEqual(wallSegments)
    expect(sideStarts(ghost!.slice(wallSegments.length))[0]).toEqual({ x: 1000, y: 500 })
  })

  it('gives a selection of walls and dimensions only the segments of the wall and dimension ghost', () => {
    const graph: Graph = { walls: [wall], dimensions: [dimension] }
    const selected = [wall.id, dimension.id]

    const ghost = grab(graph, selected, ON_THE_WALL)

    expect(ghost).toEqual(selectionGhostSegments(sceneGraph(graph), new Set(selected)))
    expect(ghost).toHaveLength(2)
  })
})
