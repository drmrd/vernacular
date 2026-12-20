import { clipToHalfPlanes, insideHalfPlanes } from '../geometry/convex-clip'
import { polygonArea } from '../geometry/polygon'
import { JOIN_DISTANCE_MM, LENGTH_TOLERANCE_MM } from '../geometry/tolerance'
import type { Porch } from '../model/porch'
import type { Project } from '../model/types'
import { createPlanGeometryDeriver } from '../topology/floor-plan-geometry'
import { edgeLength } from './porch-flight-span'

// Keeps the rooms of a floor, because a drag of a porch handle asks for them on each pointer move.
const planGeometryOf = createPlanGeometryDeriver()

/**
 * The area, in square millimeters, of the porch inside the outer outlines of the floor's rooms,
 * summed over the rooms. The outline of the porch must be wound counterclockwise.
 */
export function porchAreaInsideTheHouse(project: Project, floorId: string, porch: Porch): number {
  const floor = project.floors.find((candidate) => candidate.id === floorId)
  if (floor === undefined) return 0
  const halfPlanes = insideHalfPlanes(porch.outline.map((edge) => edge.start))
  return planGeometryOf(floor, project.roomRecords)
    .rooms.map((room) => Math.abs(polygonArea(clipToHalfPlanes(room.outerPolygon, halfPlanes))))
    .reduce((sum, area) => sum + area, 0)
}

/** The area of a strip of the given depth along the longest side of the porch. */
function stripArea({ outline }: Porch, depth: number): number {
  return depth * Math.max(...outline.map((edge) => edgeLength(outline, edge)))
}

/** Whether the porch overlaps the house by more than a strip as deep as a join. */
export function standsInsideTheHouse(project: Project, floorId: string, porch: Porch): boolean {
  return porchAreaInsideTheHouse(project, floorId, porch) > stripArea(porch, JOIN_DISTANCE_MM)
}

/**
 * Why a handle may not change the porch from `before` to `after`: the result stands inside the
 * house. A porch that already stood there may change as long as the overlap does not get larger.
 */
// eslint-disable-next-line max-params -- the porch before and after the change, on one floor
export function porchHandleChangeRefusal(
  project: Project,
  floorId: string,
  before: Porch,
  after: Porch,
): 'inside-the-house' | undefined {
  if (!standsInsideTheHouse(project, floorId, after)) return undefined
  const growth =
    porchAreaInsideTheHouse(project, floorId, after) -
    porchAreaInsideTheHouse(project, floorId, before)
  return growth > stripArea(after, LENGTH_TOLERANCE_MM) ? 'inside-the-house' : undefined
}
