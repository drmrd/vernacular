import { describe, it, expect } from 'vitest'
import {
  createEmptyProject,
  createFloor,
  createOpening,
  createWall,
  linePath,
  type Project,
  type SceneGraph,
  type WallSceneNode,
} from '../../core'
import { placeOpeningTarget, placementOverlap } from './place-opening'
import { sceneGraph, sceneNode } from '../../core/scene/scene-node-test-support'

const FLOOR_ID = 'g'
const WALL_THICKNESS_MM = 114
const WALL_LENGTH_MM = 2000
const TOLERANCE_MM = 150
const NEAR_OFFSET_MM = 50
const FAR_OFFSET_MM = 500
const MIDPOINT_MM = 1000

function wall(
  id: string,
  start: { x: number; y: number },
  end: { x: number; y: number },
): WallSceneNode {
  return sceneNode<WallSceneNode>({
    id,
    kind: 'wall',
    floorId: FLOOR_ID,
    path: linePath(start, end),
    thickness: WALL_THICKNESS_MM,
  })
}

function scene(walls: WallSceneNode[]): SceneGraph {
  return sceneGraph({
    nodes: [],
    walls,
    rooms: [],
    underlays: [],
    openings: [],
    dimensions: [],
    stairs: [],
    furniture: [],
  })
}

const horizontalWall = (id: string, y = 0): WallSceneNode =>
  wall(id, { x: 0, y }, { x: WALL_LENGTH_MM, y })

describe('placeOpeningTarget', () => {
  it('targets the wall within tolerance, stripping the node prefix and projecting the position', () => {
    const graph = scene([horizontalWall('wall:w1')])

    expect(placeOpeningTarget(graph, { x: MIDPOINT_MM, y: NEAR_OFFSET_MM }, TOLERANCE_MM)).toEqual({
      floorId: FLOOR_ID,
      hostWallId: 'w1',
      position: MIDPOINT_MM,
    })
  })

  it('returns null when no wall is within tolerance of the world point', () => {
    const graph = scene([horizontalWall('wall:w1')])

    expect(placeOpeningTarget(graph, { x: MIDPOINT_MM, y: FAR_OFFSET_MM }, TOLERANCE_MM)).toBeNull()
  })

  it('targets the nearest wall within tolerance when several are in range', () => {
    const graph = scene([horizontalWall('wall:far', FAR_OFFSET_MM), horizontalWall('wall:near', 0)])

    expect(placeOpeningTarget(graph, { x: MIDPOINT_MM, y: NEAR_OFFSET_MM }, TOLERANCE_MM)).toEqual({
      floorId: FLOOR_ID,
      hostWallId: 'near',
      position: MIDPOINT_MM,
    })
  })

  it('projects a position near the wall end while the point is still within tolerance', () => {
    const graph = scene([horizontalWall('wall:w1')])

    expect(placeOpeningTarget(graph, { x: 1950, y: 30 }, TOLERANCE_MM)).toEqual({
      floorId: FLOOR_ID,
      hostWallId: 'w1',
      position: 1950,
    })
  })
})

/** A window stored at 5000 on a wall since shortened to 3000, which draws it from 2100. */
function shortenedWallProject(): Project {
  const project = createEmptyProject({
    name: 'Sample plan',
    units: 'metric',
    period: 'modern',
    appVersion: '0.0.0',
  })
  const walls = [createWall({ x: 0, y: 0 }, { x: 3000, y: 0 }, { id: 'w1' })]
  const window = createOpening({
    id: 'window',
    type: 'double-hung-window',
    hostWallId: 'w1',
    position: 5000,
    width: 900,
  })
  project.floors = [{ ...createFloor('Ground', { id: FLOOR_ID, walls }), openings: [window] }]
  return project
}

describe('placementOverlap on a shortened wall', () => {
  it.each([
    [2550, 'opening-overlap'],
    [1690, null],
  ])('judges a door at %s mm against the window where it is drawn', (position, inTheWay) => {
    const door = createOpening({
      id: 'door',
      type: 'single-swing-door',
      hostWallId: 'w1',
      position,
      width: 813,
    })

    expect(placementOverlap(shortenedWallProject(), FLOOR_ID, door)).toBe(inTheWay)
  })
})
