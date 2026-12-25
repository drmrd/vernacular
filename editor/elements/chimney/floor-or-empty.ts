import type { BayFloor, Project } from '../../../core'

const FLOOR_WITHOUT_WALLS: BayFloor = { walls: [], openings: [], bays: [] }

/** The floor with this id, or one without walls when the project has none. */
export function floorOrEmpty(project: Pick<Project, 'floors'>, floorId: string | null): BayFloor {
  return project.floors.find((floor) => floor.id === floorId) ?? FLOOR_WITHOUT_WALLS
}
