import { createChimney } from '../../model/factories'
import type { Chimney, Point, Project } from '../../model/types'
import { sampleRoof } from '../../roof/roof-samples-test-support'
import { FIRST_FLOOR_ID, createTwoFloorProject } from './svg-plan-exporter-test-fixtures'

export const STACK_CENTER: Point = { x: 2000, y: 1500 }

/** The stack that rises from the first floor of the two-floor project. */
export function firstFloorStack(): Chimney {
  return createChimney({ id: 'stack', position: STACK_CENTER, baseFloorId: FIRST_FLOOR_ID })
}

/**
 * A one-story house: the first floor of the two-floor project, a hip roof over it that
 * overhangs the walls, and a stack that crosses it.
 */
export function oneStoryHouseWithRoofAndStack(): Project {
  const project = createTwoFloorProject()
  const firstFloor = project.floors.find((floor) => floor.id === FIRST_FLOOR_ID)
  if (firstFloor === undefined) {
    throw new Error('expected the fixture to carry a first floor')
  }
  return {
    ...project,
    floors: [{ ...firstFloor, roofs: [sampleRoof()] }],
    chimneys: [firstFloorStack()],
  }
}

/** The same project with every roof taken off its floors. */
export function withoutRoofs(project: Project): Project {
  return { ...project, floors: project.floors.map((floor) => ({ ...floor, roofs: [] })) }
}
