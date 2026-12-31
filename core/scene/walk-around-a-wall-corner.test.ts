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

const RADII_MM = [250, 200]
/** A step may end up to 1 mm too close to a wall, so that a walker in a gap does not stick. */
const OVERLAP_MM = 1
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

/** Which way a wall is drawn: it starts at the corner, or it ends there. */
type Direction = 'from' | 'to'

interface Corner {
  first: number
  second: number
  degrees: number
  drawn: readonly [Direction, Direction]
}

function wallAtOrigin(farEnd: Point, thickness: number, drawn: Direction): WallSceneNode {
  return drawn === 'from'
    ? wallBetween(ORIGIN, farEnd, thickness)
    : wallBetween(farEnd, ORIGIN, thickness)
}

/** Two walls that meet at the origin: the first along plan x, the second `degrees` from it. */
function wallsThatMeet({ first, second, degrees, drawn }: Corner): WallSceneNode[] {
  const turn = radians(degrees)
  const farEnd = { x: WALL_LENGTH_MM * Math.cos(turn), y: WALL_LENGTH_MM * Math.sin(turn) }
  return [
    wallAtOrigin({ x: WALL_LENGTH_MM, y: 0 }, first, drawn[0]),
    wallAtOrigin(farEnd, second, drawn[1]),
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

interface Walk {
  walls: readonly WallSceneNode[]
  radius: number
  from: PlanarPoint
  degrees: number
}

/** Where a walker stands after each step who keeps one heading from `from`. */
function walk({ walls, radius, from, degrees }: Walk): PlanarPoint[] {
  const segments = [...wallCornerSegmentsForWalk(walls), ...wallSegmentsForWalk(walls, [])]
  let walker = from
  return Array.from({ length: STEPS }, () => {
    const target = ahead(walker, degrees, STEP_MM)
    walker = sweepWalkCollision(walker, target, { segments, radius })
    return walker
  })
}

const THICK_CORNER: Corner = { first: 450, second: 450, degrees: 90, drawn: ['from', 'from'] }

const corners: Corner[] = [
  ...[114, 450, 600].flatMap((thickness) =>
    [60, 90].map((degrees) => ({
      ...THICK_CORNER,
      first: thickness,
      second: thickness,
      degrees,
    })),
  ),
  { ...THICK_CORNER, second: 114 },
  { ...THICK_CORNER, drawn: ['to', 'to'] },
  { ...THICK_CORNER, drawn: ['to', 'from'] },
  { ...THICK_CORNER, drawn: ['from', 'to'] },
]

describe.each(RADII_MM)(
  'walking with a radius of %s mm toward the corner of two walls',
  (radius) => {
    it.each(corners)(
      'keeps the walker at their radius from walls of $first and $second mm at $degrees degrees, drawn $drawn.0 and $drawn.1 it',
      (corner) => {
        const walls = wallsThatMeet(corner)
        const distance = distanceToDrawnWalls(walls)
        const starts = Array.from({ length: 36 }, (_, i) => i * 10)
          .map((bearing) => ({ bearing, from: ahead({ x: 0, z: 0 }, bearing, START_MM) }))
          .filter(({ from }) => distance(from) >= radius)

        const closest = starts.map(({ bearing, from }) =>
          Math.min(...walk({ walls, radius, from, degrees: bearing + 180 }).map(distance)),
        )

        expect(closest.length).toBeGreaterThan(20)
        expect(Math.min(...closest)).toBeGreaterThanOrEqual(radius - OVERLAP_MM)
      },
    )
  },
)

describe.each(RADII_MM)(
  'walking with a radius of %s mm around a corner of 450 mm walls',
  (radius) => {
    const walls = wallsThatMeet(THICK_CORNER)
    /** The walls lie toward world +x and -z, so their outside corner is at -x and +z. */
    const drawnCorner: PlanarPoint = { x: -225, z: 225 }
    const besideTheFace = drawnCorner.z + radius

    it('lets the walker come as near to the corner as to a wall face', () => {
      const path = walk({
        walls,
        radius,
        from: ahead(drawnCorner, 135, START_MM),
        degrees: 135 + 180,
      })

      const closest = Math.min(...path.map(distanceToDrawnWalls(walls)))

      expect(closest).toBeLessThanOrEqual(radius + 1)
    })

    it.each([0, 10])('slides the walker onto the wall face, aimed %s degrees into it', (into) => {
      const path = walk({
        walls,
        radius,
        from: { x: drawnCorner.x - 1000, z: besideTheFace },
        degrees: -into,
      })

      expect(path.at(-1)!.x).toBeGreaterThan(drawnCorner.x + 500)
    })

    it.each([0, 10])('slides the walker off the wall face, aimed %s degrees into it', (into) => {
      const path = walk({ walls, radius, from: { x: 1500, z: besideTheFace }, degrees: 180 + into })

      expect(path.at(-1)!.x).toBeLessThan(drawnCorner.x - 500)
    })
  },
)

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
    {
      name: 'a piece too short to draw',
      walls: [
        wallBetween(south, north, 600),
        wallBetween({ x: 100, y: -3000 }, { x: 100, y: 3000 }, 114),
        wallBetween(ORIGIN, { x: 100, y: 0 }, 114),
      ],
    },
  ])('add nothing for a walker to keep away from: $name', ({ walls }) => {
    expect(wallCornerSegmentsForWalk(walls)).toEqual([])
  })
})
