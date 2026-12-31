import { afterEach, describe, expect, it, vi } from 'vitest'
import {
  GROUND,
  MIDDLE,
  WALKER_RADIUS_MM,
  enterWalk,
  leaveWalk,
  walk,
  type Spot,
} from './walk-solids-test-support'

vi.mock('@react-three/fiber', async () =>
  (await import('./fiber-frame-test-support')).fiberStandIn(),
)

afterEach(leaveWalk)

const START_MM = 1500
/** Doors of 16 and 18 inches, common for the closets of old houses. */
const CLOSET_DOORS = [406, 457]
const WALLS_AND_HEADINGS = [114, 450].flatMap((wall) => [
  { wall, heading: 'straight on', degrees: 0 },
  { wall, heading: 'at a slant', degrees: 20 },
])

/** Walks 4500 mm from outside at the middle of the open door; north, into the house, is -z. */
function walkAtTheDoor(door: number, wall: number, degrees: number): Spot[] {
  const yaw = (degrees * Math.PI) / 180
  const from = { x: MIDDLE - START_MM * Math.sin(yaw), z: START_MM * Math.cos(yaw) }
  enterWalk({ openDoorWidth: door, wallThickness: wall, floorId: GROUND.id, from, yaw })
  return walk('KeyW', 90)
}

describe('walking at a narrow open door', () => {
  it.each(CLOSET_DOORS.flatMap((door) => WALLS_AND_HEADINGS.map((way) => ({ door, ...way }))))(
    'goes through a door of $door mm in a $wall mm wall, walking $heading',
    ({ door, wall, degrees }) => {
      const end = walkAtTheDoor(door, wall, degrees).at(-1)!

      expect(end.z).toBeLessThan(-wall / 2 - 1000)
    },
  )

  it.each(WALLS_AND_HEADINGS)(
    'stops at a door of 380 mm in a $wall mm wall, walking $heading',
    ({ wall, degrees }) => {
      const path = walkAtTheDoor(380, wall, degrees)

      const nearest = Math.min(...path.map(({ z }) => z))
      expect(nearest).toBeGreaterThan(wall / 2)
      expect(nearest).toBeLessThan(wall / 2 + WALKER_RADIUS_MM)
    },
  )
})
