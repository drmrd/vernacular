import {
  isRoofCovered,
  placedRoofBodies,
  placedRoofBodyOf,
  type Project,
  type Roof,
} from '../../../core'

/**
 * Whether the project's roofs would hide the whole new roof, placed on its floor last in the pass, so it loses
 * every surface it shares with an existing roof.
 */
export function isRoofCoveredOnFloor(project: Project, floorId: string, roof: Roof): boolean {
  const roofs = placedRoofBodies(project)
  return project.floors
    .filter((floor) => floor.id === floorId)
    .some((floor) =>
      isRoofCovered(placedRoofBodyOf({ source: roof, roof }, floor, roofs.length), roofs),
    )
}
