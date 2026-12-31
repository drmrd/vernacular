import { describe, expect, it } from 'vitest'

import { linePath } from '../geometry/wall-path'
import { pointInPolygon } from '../geometry/polygon'
import { distanceToSegment } from '../geometry/segment'
import {
  cutWallsOfFloor,
  wallCornerSegmentsForWalk,
  wallSegmentsForWalk,
  type PlanarPoint,
} from '../index'
import type { Point } from '../model/types'
import type { WallSceneNode } from './scene-graph'
import { sceneNode } from './scene-node-test-support'
import { sweepWalkCollision } from './walk-collision'

const RADIUS_MM = 250
/** A step may end up to 1 mm too close to a wall, so that a walker in a gap does not stick. */
const NEAREST_MM = RADIUS_MM - 1
const STEP_MM = 50
const STEPS = 60
const START_MM = 1800
const WALL_LENGTH_MM = 6000
const ORIGIN: Point = { x: 0, y: 0 }

const radians = (degrees: number): number => (degrees * Math.PI) / 180

/** The world point `reach` millimeters from `from`; 0 degrees is world x and 90 is world z. */
function ahead(from: PlanarPoint, degrees: number, reach: number): PlanarPoint {
  const turn = radians(degrees)
  return { x: from.x + reach * Math.cos(turn), z: from.z + reach * Math.sin(turn) }
}

function wallBetween(start: Point, end: Point, thickness = 450): WallSceneNode {
  return sceneNode<WallSceneNode>({
    id: `wall:from-${start.x},${start.y}-to-${end.x},${end.y}`,
    kind: 'wall',
    floorId: 'g',
    path: linePath(start, end),
    thickness,
  })
}

interface Corner {
  first: number
  second: number
  degrees: number
}

/** Two walls from the origin: the first along plan x, the second `degrees` away from it. */
function wallsThatMeet({ first, second, degrees }: Corner): WallSceneNode[] {
  const turn = radians(degrees)
  const farEnd = { x: WALL_LENGTH_MM * Math.cos(turn), y: WALL_LENGTH_MM * Math.sin(turn) }
  return [
    wallBetween(ORIGIN, { x: WALL_LENGTH_MM, y: 0 }, first),
    wallBetween(ORIGIN, farEnd, second),
  ]
}

/** How far a walker stands from the walls as they are drawn; 0 inside them. */
function distanceToDrawnWalls(walls: readonly WallSceneNode[]): (at: PlanarPoint) => number {
  const { solid } = cutWallsOfFloor(walls, [])
  return ({ x, z }) => {
    const point = { x, y: -z }
    const distances = solid.map((ring) =>
      pointInPolygon(point, ring)
        ? 0
        : Math.min(
            ...ring.map((from, i) => distanceToSegment(point, from, ring[(i + 1) % ring.length]!)),
          ),
    )
    return Math.min(...distances)
  }
}

/** Where a walker stands after each step who keeps one heading from `from`. */
function walk(walls: readonly WallSceneNode[], from: PlanarPoint, degrees: number): PlanarPoint[] {
  const segments = [...wallCornerSegmentsForWalk(walls), ...wallSegmentsForWalk(walls, [])]
  let walker = from
  return Array.from({ length: STEPS }, () => {
    const target = ahead(walker, degrees, STEP_MM)
    walker = sweepWalkCollision(walker, target, { segments, radius: RADIUS_MM })
    return walker
  })
}

const corners: Corner[] = [
  ...[114, 450, 600].flatMap((thickness) =>
    [60, 90].map((degrees) => ({ first: thickness, second: thickness, degrees })),
  ),
  { first: 450, second: 114, degrees: 90 },
]

describe('walking toward the corner that two walls draw', () => {
  it.each(corners)(
    'keeps the walker at their radius from walls of $first and $second mm at $degrees degrees',
    (corner) => {
      const walls = wallsThatMeet(corner)
      const distance = distanceToDrawnWalls(walls)
      const starts = Array.from({ length: 36 }, (_, i) => i * 10)
        .map((bearing) => ({ bearing, from: ahead({ x: 0, z: 0 }, bearing, START_MM) }))
        .filter(({ from }) => distance(from) >= RADIUS_MM)

      const closest = starts.map(({ bearing, from }) =>
        Math.min(...walk(walls, from, bearing + 180).map(distance)),
      )

      expect(closest.length).toBeGreaterThan(20)
      expect(Math.min(...closest)).toBeGreaterThanOrEqual(NEAREST_MM)
    },
  )
})

describe('walking around the outside of a corner of 450 mm walls', () => {
  const walls = wallsThatMeet({ first: 450, second: 450, degrees: 90 })
  /** The walls lie toward world +x and -z, so their outside corner is at -x and +z. */
  const drawnCorner: PlanarPoint = { x: -225, z: 225 }
  const besideTheFace = drawnCorner.z + RADIUS_MM

  it('lets the walker come as near to the corner as to a wall face', () => {
    const path = walk(walls, ahead(drawnCorner, 135, START_MM), 135 + 180)

    const closest = Math.min(...path.map(distanceToDrawnWalls(walls)))

    expect(closest).toBeLessThanOrEqual(RADIUS_MM + 1)
  })

  it.each([0, 10])('slides the walker onto the wall face, aimed %s degrees into it', (into) => {
    const path = walk(walls, { x: -1500, z: besideTheFace }, -into)

    expect(path.at(-1)!.x).toBeGreaterThan(drawnCorner.x + 500)
  })

  it.each([0, 10])('slides the walker off the wall face, aimed %s degrees into it', (into) => {
    const path = walk(walls, { x: 1500, z: besideTheFace }, 180 + into)

    expect(path.at(-1)!.x).toBeLessThan(drawnCorner.x - 500)
  })
})

describe('walls that draw no corner past the place where they meet', () => {
  const east: Point = { x: 3000, y: 0 }
  const west: Point = { x: -3000, y: 0 }
  const north: Point = { x: 0, y: 3000 }
  const south: Point = { x: 0, y: -3000 }

  it.each([
    { name: 'one wall', walls: [wallBetween(west, east)] },
    { name: 'two walls in line', walls: [wallBetween(west, ORIGIN), wallBetween(ORIGIN, east)] },
    { name: 'a T', walls: [wallBetween(west, east), wallBetween(ORIGIN, north)] },
    { name: 'an X', walls: [wallBetween(west, east), wallBetween(south, north)] },
  ])('add nothing for a walker to keep away from: $name', ({ walls }) => {
    expect(wallCornerSegmentsForWalk(walls)).toEqual([])
  })
})
