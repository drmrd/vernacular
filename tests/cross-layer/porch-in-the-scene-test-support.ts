import { createFloor, type Porch, type Project } from '../../core'
import {
  GROUND_ID,
  LONGER_WALL_LENGTH_MM,
  UPPER_ELEVATION_MM,
  UPPER_ID,
  emptyProject,
  onFloor,
  wallOn,
} from './roof-and-chimney-in-the-scene-test-support'
import { SAMPLE_PORCH_CONTEXT, samplePorch } from '../../core/porch/porch-samples-test-support'

export { GROUND_ID, UPPER_ELEVATION_MM, UPPER_ID }
export const UPPER_PORCH_ID = 'porch-upper'
const DEEPER_DECK_DROP_MM = 600
const LOWERED_GRADE_MM = -1500

/** Floors at 0 and 3000 with a wall each and the sample porch on the lower floor. */
export function houseWithPorch(): Project {
  const ground = createFloor('Ground', {
    id: GROUND_ID,
    elevation: 0,
    walls: [wallOn('ground-wall')],
  })
  const upper = createFloor('Upper', {
    id: UPPER_ID,
    elevation: UPPER_ELEVATION_MM,
    walls: [wallOn('upper-wall')],
  })
  return {
    ...emptyProject(),
    site: { gradeElevation: SAMPLE_PORCH_CONTEXT.gradeElevation },
    floors: [{ ...ground, porches: [samplePorch()] }, upper],
  }
}

/** One floor at `elevation` that holds the sample porch and no wall or room. */
export function porchOnlyProject(elevation = 0): Project {
  const floor = createFloor('Ground', { id: GROUND_ID, elevation })
  return { ...emptyProject(), floors: [{ ...floor, porches: [samplePorch()] }] }
}

/** The project with a second porch on the upper floor; every other object is shared with it. */
export function withUpperPorch(project: Project): Project {
  const porch: Porch = samplePorch({ id: UPPER_PORCH_ID })
  return onFloor(project, UPPER_ID, (floor) => ({ ...floor, porches: [porch] }))
}

/** The project with the wall of the ground floor longer; every other object is shared with it. */
export function withLongerGroundWall(project: Project): Project {
  return onFloor(project, GROUND_ID, (floor) => ({
    ...floor,
    walls: [wallOn('ground-wall', LONGER_WALL_LENGTH_MM)],
  }))
}

/** The project with the deck of the lower porch dropped further; every other object is shared. */
export function withDeeperDeckDrop(project: Project): Project {
  return onFloor(project, GROUND_ID, (floor) => ({
    ...floor,
    porches: (floor.porches ?? []).map((porch) => ({ ...porch, deckDrop: DEEPER_DECK_DROP_MM })),
  }))
}

/** The project with the site grade lowered; every other object is shared with it. */
export function withLoweredGrade(project: Project): Project {
  return { ...project, site: { gradeElevation: LOWERED_GRADE_MM } }
}

/** The project with the lower porch removed. */
export function withoutPorch(project: Project): Project {
  return onFloor(project, GROUND_ID, (floor) => ({ ...floor, porches: [] }))
}
