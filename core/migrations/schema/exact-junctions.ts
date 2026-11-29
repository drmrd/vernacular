import { distance } from '../../geometry/point'
import { LEGACY_JUNCTION_MERGE_MM } from '../../geometry/tolerance'
import type { Floor, Wall } from '../../model/types'
import type { ProjectShape } from '../types'

/** The counts the junction migration returns with the project it rewrote. */
export interface ExactJunctionReport {
  readonly wallsSetToNoLength: number
}

/**
 * Writes the junctions of the old 1 mm graph rule into the walls of each floor. A wall the old
 * rule skipped, one whose ends are within the merge distance, gets its end set to its start, so
 * the derivation sets it aside as a wall of no length; it keeps its id and everything tied to it.
 * A wall that already has no length stays as it is.
 */
export function exactJunctions(project: ProjectShape): {
  readonly project: ProjectShape
  readonly report: ExactJunctionReport
} {
  let wallsSetToNoLength = 0
  const floors = project.floors
  if (!Array.isArray(floors)) {
    return { project, report: { wallsSetToNoLength } }
  }
  const migratedFloors = (floors as Floor[]).map((floor) => {
    if (!Array.isArray(floor.walls)) return floor
    return {
      ...floor,
      walls: floor.walls.map((wall: Wall): Wall => {
        const length = distance(wall.start, wall.end)
        if (length === 0 || length > LEGACY_JUNCTION_MERGE_MM) return wall
        wallsSetToNoLength += 1
        return { ...wall, end: wall.start }
      }),
    }
  })
  return { project: { ...project, floors: migratedFloors }, report: { wallsSetToNoLength } }
}
