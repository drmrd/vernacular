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
 */
export function exactJunctions(project: ProjectShape): {
  readonly project: ProjectShape
  readonly report: ExactJunctionReport
} {
  let wallsSetToNoLength = 0
  const floors = project.floors as Floor[]
  const migratedFloors = floors.map((floor) => ({
    ...floor,
    walls: floor.walls.map((wall): Wall => {
      if (distance(wall.start, wall.end) > LEGACY_JUNCTION_MERGE_MM) return wall
      wallsSetToNoLength += 1
      return { ...wall, end: wall.start }
    }),
  }))
  return { project: { ...project, floors: migratedFloors }, report: { wallsSetToNoLength } }
}
