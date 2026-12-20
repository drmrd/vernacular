import type { Project, Wall } from '../../../core'

/** The walls of a floor, or none when the project has no such floor. */
export function wallsOfFloor(
  project: Pick<Project, 'floors'>,
  floorId: string | null,
): readonly Wall[] {
  return project.floors.find((floor) => floor.id === floorId)?.walls ?? []
}
