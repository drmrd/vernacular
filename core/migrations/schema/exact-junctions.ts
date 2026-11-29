import { distance } from '../../geometry/point'
import { LEGACY_JUNCTION_MERGE_MM } from '../../geometry/tolerance'
import type { Floor, Point, Wall } from '../../model/types'
import type { ProjectShape } from '../types'
import { legacyWallGraph } from './legacy-wall-graph'

/** The counts the junction migration returns with the project it rewrote. */
export interface ExactJunctionReport {
  readonly endsMoved: number
  readonly largestMoveMm: number
  readonly wallsSetToNoLength: number
}

type MutableReport = { -readonly [Key in keyof ExactJunctionReport]: ExactJunctionReport[Key] }

/**
 * Writes the junctions of the old 1 mm graph rule into the walls of each floor. A wall the old
 * rule skipped, one whose ends are within the merge distance, gets its end set to its start, so
 * the derivation sets it aside as a wall of no length; it keeps its id and everything tied to it.
 * A wall that already has no length stays as it is. Every other end takes the point of the
 * vertex the old graph merged it into, so all ends at one junction are one point.
 */
export function exactJunctions(project: ProjectShape): {
  readonly project: ProjectShape
  readonly report: ExactJunctionReport
} {
  const report: MutableReport = { endsMoved: 0, largestMoveMm: 0, wallsSetToNoLength: 0 }
  const floors = project.floors
  if (!Array.isArray(floors)) {
    return { project, report }
  }
  const migratedFloors = (floors as Floor[]).map((floor) => {
    if (!Array.isArray(floor.walls)) return floor
    const { vertices } = legacyWallGraph(floor.walls)
    return { ...floor, walls: floor.walls.map((wall) => migrateWall(wall, vertices, report)) }
  })
  return { project: { ...project, floors: migratedFloors }, report }
}

function migrateWall(wall: Wall, vertices: readonly Point[], report: MutableReport): Wall {
  const length = distance(wall.start, wall.end)
  if (length === 0) return wall
  if (length <= LEGACY_JUNCTION_MERGE_MM) {
    report.wallsSetToNoLength += 1
    recordMove(wall.end, wall.start, report)
    return { ...wall, end: wall.start }
  }
  const start = junctionOf(wall.start, vertices, report)
  const end = junctionOf(wall.end, vertices, report)
  if (start === wall.start && end === wall.end) return wall
  return { ...wall, start, end }
}

/**
 * The old merge gave an end the first vertex within the merge distance, and every vertex added
 * after the ends is a crossing, so the first such vertex in the finished list is the end's own.
 */
function junctionOf(end: Point, vertices: readonly Point[], report: MutableReport): Point {
  const junction = vertices.find((vertex) => distance(vertex, end) <= LEGACY_JUNCTION_MERGE_MM)
  // No vertex is within reach of an end with a malformed coordinate, not even the end itself.
  if (junction === undefined || (junction.x === end.x && junction.y === end.y)) return end
  recordMove(end, junction, report)
  return junction
}

function recordMove(from: Point, to: Point, report: MutableReport): void {
  report.endsMoved += 1
  report.largestMoveMm = Math.max(report.largestMoveMm, distance(from, to))
}
