import { requireRule } from '../model/require-rule'
import type { Floor, Opening } from '../model/types'

/** Requires that the wall of the opening is on the floor. */
export function requireHostWall(floor: Floor, opening: Opening): void {
  requireRule(
    floor.walls.some((wall) => wall.id === opening.hostWallId),
    'opening/host-wall',
    'The wall of the opening is not on this floor',
  )
}
