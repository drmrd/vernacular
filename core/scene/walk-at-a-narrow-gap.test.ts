import { describe, expect, it } from 'vitest'

import type { ChimneySceneNode } from './chimney-scene-node'
import { sceneNode } from './scene-node-test-support'
import {
  chimneySegmentsForWalk,
  sweepWalkCollision,
  type PlanarPoint,
  type WallSegment,
} from './walk-collision'
import {
  MIDDLE_MM,
  RADIUS_MM,
  walk,
  wallWithDoors,
} from './walk-through-a-thick-wall-door-test-support'

const STEP_MM = 50
/** The nearest the walker comes to a face: the radius, less the millimeter that a step may overlap. */
const NEAREST_MM = RADIUS_MM - 1

/** The points of a walk of 60 steps at a heading of `degrees` from the z axis. */
function pathAt(from: PlanarPoint, degrees: number, segments: WallSegment[]): PlanarPoint[] {
  const turn = (degrees * Math.PI) / 180
  const stride = { x: STEP_MM * Math.sin(turn), z: STEP_MM * Math.cos(turn) }
  let walker = from
  return Array.from({ length: 60 }, () => {
    const ahead = { x: walker.x + stride.x, z: walker.z + stride.z }
    walker = sweepWalkCollision(walker, ahead, { segments, radius: RADIUS_MM })
    return walker
  })
}

describe('a walker who stands in a doorway of 457 mm in a wall of 114 mm', () => {
  const DOOR = { width: 457 }
  const HALF_WALL_MM = 57
  const segments = wallWithDoors({ thickness: 2 * HALF_WALL_MM }, [DOOR])

  const starts = [-0.3, 0, 0.3].map((share) => MIDDLE_MM + share * DOOR.width)
  const headings = [
    { way: 'south', side: 1, degrees: 20 },
    { way: 'south', side: 1, degrees: -20 },
    { way: 'north', side: -1, degrees: 160 },
    { way: 'north', side: -1, degrees: -160 },
  ]

  it.each(starts.flatMap((x) => headings.map((heading) => ({ x, ...heading }))))(
    'leaves it to the $way at $degrees degrees from x = $x, and never enters the wall',
    ({ x, side, degrees }) => {
      const path = pathAt({ x, z: 0 }, degrees, segments)

      expect(path.at(-1)!.z * side).toBeGreaterThan(HALF_WALL_MM + 600)
      for (const point of path.filter(({ z }) => Math.abs(z) < HALF_WALL_MM)) {
        expect(Math.abs(point.x - MIDDLE_MM)).toBeLessThan(DOOR.width / 2)
      }
    },
  )
})

describe('a walker who comes to a gap of 480 mm between a chimney stack and a wall', () => {
  const WALL_FACE_MM = 100
  const STACK_MM = { from: WALL_FACE_MM + 480, to: WALL_FACE_MM + 480 + 610 }
  const stack = sceneNode<ChimneySceneNode>({
    id: 'chimney:stack:f1',
    kind: 'chimney',
    chimneyId: 'stack',
    floorId: 'f1',
    corners: [
      { x: STACK_MM.from, y: -2000 },
      { x: STACK_MM.to, y: -2000 },
      { x: STACK_MM.to, y: -1000 },
      { x: STACK_MM.from, y: -1000 },
    ],
    bottom: 0,
    top: 2700,
    surface: { kind: 'chimney', chimneyId: 'stack' },
    roofOver: false,
  })
  const wall = { start: { x: 0, z: -5000 }, end: { x: 0, z: 5000 }, thickness: 200 }

  const orders = [
    { first: 'stack', segments: [...chimneySegmentsForWalk([stack]), wall] },
    { first: 'wall', segments: [wall, ...chimneySegmentsForWalk([stack])] },
  ]

  it.each(orders)('stops them before the stack, with the $first first', ({ segments }) => {
    const path = pathAt({ x: WALL_FACE_MM + RADIUS_MM, z: 0 }, 0, segments)

    expect(path.at(-1)!.z).toBeLessThan(1000)
    for (const { x, z } of path) {
      const toStack = Math.hypot(Math.max(STACK_MM.from - x, 0), Math.max(1000 - z, 0))
      expect(toStack).toBeGreaterThanOrEqual(NEAREST_MM)
      expect(x - WALL_FACE_MM).toBeGreaterThanOrEqual(NEAREST_MM)
    }
  })
})

// The free ends of the walls are round for the walker, so the gap they need is wider than the walker.
describe('the gap between the free ends of two walls of 150 mm in one line', () => {
  const HALF_WALL_MM = 75
  const gapOf = (clearMm: number): WallSegment[] => [
    { start: { x: -3000, z: 0 }, end: { x: 0, z: 0 }, thickness: 2 * HALF_WALL_MM },
    { start: { x: clearMm, z: 0 }, end: { x: clearMm + 3000, z: 0 }, thickness: 2 * HALF_WALL_MM },
  ]

  const endOf = (clearMm: number): PlanarPoint =>
    walk(gapOf(clearMm), { from: { x: clearMm / 2, z: 2000 }, key: 'forward' }).at(-1)!

  it('lets the walker through at 700 mm', () => {
    expect(endOf(700).z).toBeCloseTo(-4000)
  })

  it('stops the walker at 480 mm', () => {
    const { x, z } = endOf(480)

    expect(z).toBeGreaterThan(0)
    expect(Math.hypot(x, z)).toBeGreaterThanOrEqual(NEAREST_MM + HALF_WALL_MM)
  })
})
