import { describe, expect, it } from 'vitest'
import { linePath } from '../geometry/wall-path'
import { createEmptyProject, createFloor, createWall } from '../model/factories'
import { surfaceKey } from '../model/paint'
import type { Floor, Point, Project } from '../model/types'
import { deriveSceneGraph, type SceneGraph, type WallSceneNode } from './scene-graph'
import { emptySceneGraph } from './scene-graph-test-fixtures'
import { exteriorFaceSide, surfaceRefsByRole } from './surface-roles'
import { centeredPartitionFloor, longNorthWallFloor } from './wall-runs-test-fixtures'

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
  const eastward: WallSceneNode = {
    id: 'wall:east',
    kind: 'wall',
    floorId: 'g',
    path: linePath(point(0, 0), point(SIDE_MM, 0)),
    thickness: 200,
  }

  it('is the right side when the outward normal points to the right of the drawn direction', () => {
    expect(exteriorFaceSide(eastward, point(0, -1))).toBe('right')
  })

  it('is the left side when the outward normal points to the left of the drawn direction', () => {
    expect(exteriorFaceSide(eastward, point(0, 1))).toBe('left')
  })
})
