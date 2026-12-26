import { describe, expect, it } from 'vitest'

import { createEmptyProject, createFloor, createWall } from '../model/factories'
import type { Point, Project, Wall } from '../model/types'
import { SHED_KINDS, sampleRoof } from '../roof/roof-samples-test-support'

import { nodesOf } from './nodes-of'
import { createSceneGraphDeriver } from './scene-graph-deriver'
import { roofKind } from './roof-kind'
import type { RoofSceneNode } from './roof-scene-node'

/** A shed with a corner of 19 degrees at the top, where its two gables meet. */
const SHARP_SHED = sampleRoof(SHED_KINDS, {
  outline: [
    { id: 'south', start: { x: 0, y: 0 }, kind: 'eave' },
    { id: 'east', start: { x: 2000, y: 0 }, kind: 'gable' },
    { id: 'west', start: { x: 1000, y: 6000 }, kind: 'gable' },
  ],
})

/** How far east or west a 100 mm step square to a side of the shed moves it. */
const ACROSS_MM = (100 * Math.hypot(1, 6)) / 6
const SOUTH_EAST: Point = { x: 2000 - 100 / 6 - ACROSS_MM, y: 100 }
const SOUTH_WEST: Point = { x: 2000 - SOUTH_EAST.x, y: 100 }
/** Where the center lines of the east and west walls cross. */
const JOIN: Point = { x: 1000, y: 6 * (1000 - ACROSS_MM) }
/** A point on the center line of the east wall, well short of the join. */
const PULLED_BACK: Point = { x: 2000 - 3000 / 6 - ACROSS_MM, y: 3000 }

/** The point this fraction of the way along the east center line, from the south to the join. */
const alongEast = (fraction: number): Point => ({
  x: SOUTH_EAST.x + fraction * (JOIN.x - SOUTH_EAST.x),
  y: SOUTH_EAST.y + fraction * (JOIN.y - SOUTH_EAST.y),
})

/**
 * The 200 mm walls inside the outline, the east side running from the south through `eastPoints`,
 * one wall in line to each of them.
 */
function projectWithEastSideThrough(...eastPoints: Point[]): Project {
  const wall = (id: string, from: Point, to: Point): Wall =>
    createWall(from, to, { id, thickness: 200 })
  const walls = [
    wall('wall-south', SOUTH_WEST, SOUTH_EAST),
    ...eastPoints.map((end, n) => wall(`wall-east-${n}`, eastPoints[n - 1] ?? SOUTH_EAST, end)),
    wall('wall-west', JOIN, SOUTH_WEST),
  ]
  const floor = { ...createFloor('Ground', { id: 'f1', elevation: 0, walls }), roofs: [SHARP_SHED] }
  const project = createEmptyProject({
    name: 'House',
    units: 'metric',
    period: 'victorian',
    appVersion: '0.1.0',
  })
  return { ...project, floors: [floor] }
}

/** The project with its south wall, which stands under the eave of the shed, 300 mm thick. */
function withThickerSouthWall(project: Project): Project {
  const thicker = (wall: Wall): Wall =>
    wall.id === 'wall-south' ? { ...wall, thickness: 300 } : wall
  return {
    ...project,
    floors: project.floors.map((floor) => ({ ...floor, walls: floor.walls.map(thicker) })),
  }
}

/** The project with a second, shorter wall that runs on from the pulled back east wall to the join. */
function withEastSideClosed(project: Project): Project {
  const closing = createWall(PULLED_BACK, JOIN, { id: 'wall-east-closing', thickness: 200 })
  return {
    ...project,
    floors: project.floors.map((floor) => ({ ...floor, walls: [...floor.walls, closing] })),
  }
}

/** The plan points where the gable wall under an edge ends toward the top corner. */
function topEndOf(node: RoofSceneNode | undefined, edgeId: string): string[] {
  const gable = node?.gableWalls.find((wall) => wall.edgeId === edgeId)
  const ends = (gable?.parts ?? [])
    .flatMap((part) => part.corners)
    .filter(({ point }) => point.y > 5000)
    .map(({ point }) => `${Math.round(point.x)},${Math.round(point.y)}`)
  return [...new Set(ends)].sort()
}

describe('the roof node after a wall under a gable edge moves its end along its own line', () => {
  it.each<[string, Point[], Point[]]>([
    ['one wall', [JOIN], [PULLED_BACK]],
    [
      'two walls in line, of which only the shorter one moves',
      [alongEast(0.6), JOIN],
      [alongEast(0.6), alongEast(0.8)],
    ],
  ])(
    'is new, with gable walls that no longer end where the walls below joined, for %s',
    (_case, joined, pulledBack) => {
      const derive = createSceneGraphDeriver()
      const [first] = nodesOf(derive(projectWithEastSideThrough(...joined)), roofKind)

      const [second] = nodesOf(derive(projectWithEastSideThrough(...pulledBack)), roofKind)

      expect(second).not.toBe(first)
      expect(topEndOf(first, 'east')).toEqual(['1099,5408', '901,5375'])
      expect(topEndOf(first, 'west')).toEqual(['1099,5375', '901,5408'])
      expect(topEndOf(second, 'east')).toEqual(['1000,6000', '803,5967'])
      expect(topEndOf(second, 'west')).toEqual(['1000,6000', '1197,5967'])
    },
  )
})

describe('the roof node after a wall that stands under no gable edge changes', () => {
  it('is the same node', () => {
    const derive = createSceneGraphDeriver()
    const project = projectWithEastSideThrough(JOIN)
    const [first] = nodesOf(derive(project), roofKind)

    const [second] = nodesOf(derive(withThickerSouthWall(project)), roofKind)

    expect(first?.gableWalls).toHaveLength(2)
    expect(second).toBe(first)
  })
})

describe('the roof node after a shorter wall closes the side below a gable edge up to the corner', () => {
  it('is new, with gable walls that end where the walls below now join', () => {
    const derive = createSceneGraphDeriver()
    const project = projectWithEastSideThrough(PULLED_BACK)
    const [first] = nodesOf(derive(project), roofKind)

    const [second] = nodesOf(derive(withEastSideClosed(project)), roofKind)

    expect(second).not.toBe(first)
    expect(topEndOf(first, 'east')).toEqual(['1000,6000', '803,5967'])
    expect(topEndOf(first, 'west')).toEqual(['1000,6000', '1197,5967'])
    expect(topEndOf(second, 'east')).toEqual(['1099,5408', '901,5375'])
    expect(topEndOf(second, 'west')).toEqual(['1099,5375', '901,5408'])
  })
})

describe('the roof node after only the ends of the walls in line with its gable edges move', () => {
  /** A roof to the west that covers a strip of the shed 500 mm wide. */
  const NEIGHBOR = sampleRoof(SHED_KINDS, {
    id: 'neighbor',
    outline: sampleRoof(SHED_KINDS).outline.map((edge) => ({
      ...edge,
      start: { x: edge.start.x - 9500, y: edge.start.y },
    })),
  })

  it.each([
    ['alone', []],
    ['joined with another roof', [NEIGHBOR]],
  ])('derives its gable walls and keeps the rest of its geometry, %s', (_case, neighbors) => {
    const withNeighbors = (project: Project): Project => ({
      ...project,
      floors: project.floors.map((floor) => ({ ...floor, roofs: [SHARP_SHED, ...neighbors] })),
    })
    const joined = withNeighbors(projectWithEastSideThrough(JOIN))
    const pulledBack = withNeighbors(projectWithEastSideThrough(PULLED_BACK))
    const derive = createSceneGraphDeriver()
    const [first] = nodesOf(derive(joined), roofKind)

    const [second] = nodesOf(derive(pulledBack), roofKind)

    const [fresh] = nodesOf(createSceneGraphDeriver()(pulledBack), roofKind)
    expect(second?.gableWalls).not.toEqual(first?.gableWalls)
    expect(second).toEqual(fresh)
    expect(second?.planes).toBe(first?.planes)
    expect(second?.eaveEnds).toBe(first?.eaveEnds)
  })
})
