import { isRoofCovered, placedRoofBodies, roofBody, type Project, type Roof } from '../../../core'

/** Whether the project's roofs would hide the whole new roof, placed on the floor above them all. */
export function isRoofCoveredOnFloor(project: Project, floorId: string, roof: Roof): boolean {
  const roofs = placedRoofBodies(project)
  return project.floors
    .filter((floor) => floor.id === floorId)
    .map((floor) => ({
      body: roofBody(roof, floor),
      elevation: floor.elevation,
      floorId,
      order: roofs.length,
      source: roof,
    }))
    .some((candidate) => isRoofCovered(candidate, roofs))
}
