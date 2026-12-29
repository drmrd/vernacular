import { expect } from 'vitest'
import { HOUSE_FLOOR_ID, southBay } from '../../bay/bay-house-test-support'
import { createChimney } from '../../model/factories'
import type { Porch, PorchSteps } from '../../model/porch'
import type { Floor, Project } from '../../model/types'
import {
  BESIDE,
  boxBay,
  flight,
  house,
  porchOf,
  type PorchSides,
} from '../../porch/flight-beside-house-test-support'
import { addPorchSteps, setPorchSteps } from './porch-commands'

const PORCH_EAST_MM = 2000
const SHALLOW_SOUTH_MM = -1575
const SOUTH_FACE_MM = -75
/** A porch beside the bays of the south wall with edges 1500 long at its sides. */
export const SHALLOW: PorchSides = [0, PORCH_EAST_MM, SHALLOW_SOUTH_MM, SOUTH_FACE_MM]

const STACK_SIZE_MM = 610
/** The middle of a stack against the south face of the house. */
const STACK_MIDDLE_Y_MM = -380
const EAST_STACK_X_MM = 2800
const WEST_STACK_X_MM = -800

function stack(id: string, x: number) {
  return createChimney({
    id,
    position: { x, y: STACK_MIDDLE_Y_MM },
    width: STACK_SIZE_MM,
    depth: STACK_SIZE_MM,
    baseFloorId: HOUSE_FLOOR_ID,
  })
}

/** Stands on the south face of the house in the way of steps on the east edge of a porch. */
export const EAST_STACK = stack('east-stack', EAST_STACK_X_MM)
/** The same in front of the west edge. */
export const WEST_STACK = stack('west-stack', WEST_STACK_X_MM)

/** The project with this porch, under the id `porch`, on its ground floor. */
export function withPorch(project: Project, porch: Porch): Project {
  const [ground, ...others] = project.floors
  return { ...project, floors: [{ ...(ground as Floor), porches: [porch] }, ...others] }
}

/** The canted bay in the south wall beside a porch with these flights. */
export function besideTheBay(...steps: PorchSteps[]): Project {
  return withPorch(house([southBay()]), porchOf(BESIDE, steps))
}

/** A deep bay beside a shallow porch, so no flight 1200 wide has a place on the east edge. */
export function besideADeepBay(...steps: PorchSteps[]): Project {
  const project = { ...house([boxBay({ depth: 900 })]), chimneys: [WEST_STACK] }
  return withPorch(project, porchOf(SHALLOW, steps))
}

export function porchOnGround(project: Project): Porch {
  return project.floors[0]?.porches?.[0] as Porch
}

export function add(steps: PorchSteps) {
  return addPorchSteps(HOUSE_FLOOR_ID, 'porch', steps)
}

export function set(...steps: PorchSteps[]) {
  return setPorchSteps(HOUSE_FLOOR_ID, 'porch', steps)
}

/** The flight at a place that was worked out to a hundredth of a millimeter. */
export function movedTo(steps: PorchSteps, position: number): PorchSteps {
  return { ...steps, position: expect.closeTo(position, 2) as number }
}

/** A flight on the east edge with its own id. */
export function eastFlight(id: string, position: number, width: number): PorchSteps {
  return flight('east', position, { id, width })
}
