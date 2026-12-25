import { afterEach, describe, expect, it, vi } from 'vitest'
import { WALK_EYE_HEIGHT_MM, chimneyKind, nodesOf } from '../../core'
import { MAX_FRAME_STEP_S } from './frame-step'
import {
  GROUND,
  HEADING,
  MIDDLE,
  STACK_MM,
  STANDOFF,
  UPPER,
  WALKER_RADIUS_MM,
  WEST_WALL_FACE,
  cameraPosition,
  enterWalk,
  leaveWalk,
  stackAt,
  walk,
  walkIntoGapThenSideways,
  type Spot,
} from './walk-solids-test-support'

vi.mock('@react-three/fiber', async () =>
  (await import('./fiber-frame-test-support')).fiberStandIn(),
)

afterEach(leaveWalk)

/** Whether a spot is inside the footprint of a stack whose west face stands at `westFaceX`. */
function isInsideStack({ x, z }: Spot, westFaceX: number): boolean {
  const halfDepth = STACK_MM / 2
  return x > westFaceX && x < westFaceX + STACK_MM && Math.abs(z + MIDDLE) < halfDepth
}

const APPROACHES = [
  {
    side: 'south',
    from: { x: MIDDLE, z: -1000 },
    yaw: HEADING.north,
    stop: { x: MIDDLE, z: -MIDDLE + STANDOFF },
  },
  {
    side: 'north',
    from: { x: MIDDLE, z: -5000 },
    yaw: HEADING.south,
    stop: { x: MIDDLE, z: -MIDDLE - STANDOFF },
  },
  {
    side: 'west',
    from: { x: 1000, z: -MIDDLE },
    yaw: HEADING.east,
    stop: { x: MIDDLE - STANDOFF, z: -MIDDLE },
  },
  {
    side: 'east',
    from: { x: 5000, z: -MIDDLE },
    yaw: HEADING.west,
    stop: { x: MIDDLE + STANDOFF, z: -MIDDLE },
  },
]

describe.each([GROUND, UPPER])('walking into a chimney stack on the $id floor', (floor) => {
  it.each(APPROACHES)('stops at its $side side', ({ from, yaw, stop }) => {
    const { session } = enterWalk({ chimneys: [stackAt(MIDDLE)], floorId: floor.id, from, yaw })
    const stacked = nodesOf(session.getSceneGraph(), chimneyKind).map((node) => node.floorId)
    expect(stacked).toEqual([GROUND.id, UPPER.id])

    walk('KeyW', 60)

    const end = cameraPosition()
    expect(end.x).toBeCloseTo(stop.x, 0)
    expect(end.z).toBeCloseTo(stop.z, 0)
    expect(end.y).toBe(floor.elevation + WALK_EYE_HEIGHT_MM)
  })
})

describe('walking where a stack stands on another floor', () => {
  it('passes on the floor below the stack and stops on the floor that has it', () => {
    const { goToFloor } = enterWalk({
      chimneys: [stackAt(MIDDLE, UPPER.id)],
      floorId: GROUND.id,
      from: { x: MIDDLE, z: -1000 },
      yaw: HEADING.north,
    })

    walk('KeyW', 70)
    expect(cameraPosition().z).toBeCloseTo(-4500, 0)

    goToFloor(UPPER.id)
    walk('KeyS', 70)

    expect(cameraPosition().z).toBeCloseTo(-MIDDLE - STANDOFF, 0)
  })
})

describe('walking around a stack that stands by a wall', () => {
  const STANDS_OFF_WALL = WEST_WALL_FACE + WALKER_RADIUS_MM

  it('stays clear of both in the inner corner of a flush stack, and can walk away', () => {
    const corner = { x: STANDS_OFF_WALL, z: -MIDDLE + STANDOFF }
    enterWalk({
      chimneys: [stackAt(WEST_WALL_FACE + STACK_MM / 2)],
      floorId: GROUND.id,
      from: { x: corner.x + 1000, z: corner.z + 1000 },
      yaw: -Math.PI / 4,
    })

    const path = walk('KeyW', 120)

    expect(Math.min(...path.map((spot) => spot.x))).toBeGreaterThanOrEqual(corner.x - 0.5)
    expect(Math.min(...path.map((spot) => spot.z))).toBeGreaterThanOrEqual(corner.z - 0.5)
    expect(cameraPosition().x).toBeCloseTo(corner.x, 0)
    expect(cameraPosition().z).toBeCloseTo(corner.z, 0)

    walk('KeyS', 30)

    expect(cameraPosition().x).toBeGreaterThan(corner.x + 500)
    expect(cameraPosition().z).toBeGreaterThan(corner.z + 500)
  })

  // A 300 mm gap is narrower than the walker, so the stack and the wall push against each other.
  it.each([
    { into: 'the gap from the south', from: { x: 350, z: -1000 }, yaw: HEADING.north },
    { into: 'the gap from the north', from: { x: 350, z: -5000 }, yaw: HEADING.south },
    { into: 'the gap aslant', from: { x: 1350, z: -1445 }, yaw: -Math.atan(0.8) },
    { into: 'the stack toward the wall', from: { x: 3000, z: -MIDDLE }, yaw: HEADING.west },
  ])('crosses neither the wall nor the stack when walking into $into', ({ from, yaw }) => {
    const gap = 300
    enterWalk({
      chimneys: [stackAt(WEST_WALL_FACE + gap + STACK_MM / 2)],
      floorId: GROUND.id,
      from,
      yaw,
    })

    const path = walk('KeyW', 60, MAX_FRAME_STEP_S)

    expect(Math.min(...path.map((spot) => spot.x))).toBeGreaterThan(0)
    expect(path.filter((spot) => isInsideStack(spot, WEST_WALL_FACE + gap))).toEqual([])
  })

  it.each([30, 10])(
    'stays outside the stack after walking into the gap at %i frames per second',
    (framesPerSecond) => {
      const westFace = WEST_WALL_FACE + 300

      const path = walkIntoGapThenSideways(
        { chimneys: [stackAt(westFace + STACK_MM / 2)] },
        1 / framesPerSecond,
      )

      const nearFace = -MIDDLE + STACK_MM / 2
      expect(Math.min(...path.map((spot) => spot.z))).toBeLessThan(nearFace + 500)
      expect(Math.min(...path.map((spot) => spot.x))).toBeGreaterThanOrEqual(STANDS_OFF_WALL - 0.5)
      expect(path.filter((spot) => isInsideStack(spot, westFace))).toEqual([])
    },
  )
})
