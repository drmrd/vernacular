import { afterEach, describe, expect, it, vi } from 'vitest'
import {
  GROUND,
  WALKER_RADIUS_MM,
  WEST_WALL_FACE,
  enterWalk,
  leaveWalk,
  walk,
  type Spot,
} from './walk-solids-test-support'

vi.mock('@react-three/fiber', async () =>
  (await import('./fiber-frame-test-support')).fiberStandIn(),
)

afterEach(leaveWalk)

/** The southwest corner of the house as drawn: both outside faces run on until they meet. */
const DRAWN_CORNER: Spot = { x: -WEST_WALL_FACE, z: WEST_WALL_FACE }
const NORTHEAST = Math.PI / 4

describe('walking at the outside corner of the house', () => {
  it('stops the walker at their radius from the corner that the walls draw', () => {
    enterWalk({ floorId: GROUND.id, from: { x: -1500, z: 1500 }, yaw: NORTHEAST })

    const path = walk('KeyW', 60)

    const closest = Math.min(
      ...path.map(({ x, z }) => Math.hypot(x - DRAWN_CORNER.x, z - DRAWN_CORNER.z)),
    )
    // A step may end up to 1 mm too close to a wall, so that a walker in a gap does not stick.
    expect(closest).toBeGreaterThanOrEqual(WALKER_RADIUS_MM - 1)
    expect(closest).toBeLessThanOrEqual(WALKER_RADIUS_MM + 1)
  })
})
