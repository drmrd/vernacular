import type { BayFloor, Project } from '../../../core'

const FLOOR_WITHOUT_WALLS: BayFloor = { walls: [], openings: [], bays: [] }

/** The floor whose drawn walls a stack stands beside, or one without walls when none has the id. */
export function floorOfWalls(project: Pick<Project, 'floors'>, floorId: string | null): BayFloor {
  return project.floors.find((floor) => floor.id === floorId) ?? FLOOR_WITHOUT_WALLS
}
