import {
  houseFloor,
  houseProject,
  houseWall,
  houseWalls,
} from '../../../core/bay/bay-house-test-support'
import { EAST_STACK } from '../../../core/commands/handlers/porch-steps-beside-house-test-support'
import type { Bay } from '../../../core/model/bay'
import type { Chimney, Project, Wall } from '../../../core/model/types'
import {
  BESIDE,
  onGrade,
  porchOf,
  SIDE_STEPS,
} from '../../../core/porch/flight-beside-house-test-support'

interface HouseParts {
  bays?: Bay[]
  chimneys?: Chimney[]
  walls?: Wall[]
}

/** The house with these parts and, on its ground floor, a porch with steps that run east. */
export function steppedHouse({ bays = [], chimneys = [], walls = [] }: HouseParts = {}): Project {
  const porches = [porchOf(BESIDE, [SIDE_STEPS])]
  const ground = houseFloor(bays, { walls: [...houseWalls(), ...walls], porches })
  return { ...onGrade(houseProject(ground)), chimneys }
}

/** A free wall east of the porch that runs north and ends at this y. */
export function fence(endY: number): Wall {
  return houseWall('fence', { x: 2600, y: -3000 }, { x: 2600, y: endY })
}

/** The east stack moved along the south face of the house to this x. */
export function stackAt(x: number): Chimney {
  return { ...EAST_STACK, position: { x, y: EAST_STACK.position.y } }
}
