import { clipToHalfPlanes, insideHalfPlanes } from '../geometry/convex-clip'
import { cornersOf } from '../geometry/convex-loop-rules'
import { polygonArea } from '../geometry/polygon'
import { JOIN_DISTANCE_MM, LENGTH_TOLERANCE_MM } from '../geometry/tolerance'
import type { Porch } from '../model/porch'
import type { Floor, Point, Project } from '../model/types'
import { createPlanGeometryDeriver } from '../topology/floor-plan-geometry'
import { getOrCreate } from '../topology/get-or-create'
import { edgeLength } from './porch-flight-span'

// Keeps the rooms of a floor, because a drag of a porch handle asks for them on each pointer move.
const planGeometryOf = createPlanGeometryDeriver()

const floorWithoutBays = new WeakMap<Floor, Floor>()

/** The floor with its bays left out: one copy for each floor, so its plan geometry stays kept. */
function withoutBays(floor: Floor): Floor {
  return getOrCreate(floorWithoutBays, floor, () => ({ ...floor, bays: [] }))
}

/**
 * The outer outlines of the rooms of the floor, which together cover the house out to its outer
 * faces. A porch may stand across a bay, so the rooms are the ones inside the drawn walls.
 */
export function houseOutlines(project: Project, floor: Floor): Point[][] {
  return planGeometryOf(withoutBays(floor), project.roomRecords).rooms.map(
    (room) => room.outerPolygon,
  )
}

function trianglesFromFirstCorner([first, ...others]: readonly Point[]): Point[][] {
  return others.slice(1).map((corner, index) => [first ?? corner, others[index] ?? corner, corner])
}

/**
 * The area of the room inside the triangle, negative for a clockwise triangle. Around an inside
 * corner some triangles of an outline run clockwise and take away what the others cover too much.
 */
function signedOverlap(room: readonly Point[], triangle: readonly Point[]): number {
  const isClockwise = polygonArea(triangle) < 0
  const halfPlanes = insideHalfPlanes(isClockwise ? [...triangle].reverse() : triangle)
  const area = Math.abs(polygonArea(clipToHalfPlanes(room, halfPlanes)))
  return isClockwise ? -area : area
}

/**
 * The area, in square millimeters, of the porch inside the outer outlines of the floor's rooms,
 * summed over the rooms inside the drawn walls.
 */
export function porchAreaInsideTheHouse(project: Project, floorId: string, porch: Porch): number {
  const floor = project.floors.find((candidate) => candidate.id === floorId)
  if (floor === undefined) return 0
  const house = houseOutlines(project, floor)
  const triangles = trianglesFromFirstCorner(cornersOf(porch.outline))
  const areaInTriangles = (room: readonly Point[]): number =>
    triangles.reduce((sum, triangle) => sum + signedOverlap(room, triangle), 0)
  return house.reduce((sum, room) => sum + Math.abs(areaInTriangles(room)), 0)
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
