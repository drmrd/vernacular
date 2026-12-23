import {
  createOpening,
  distance,
  keptOnHostWall,
  openingOverlapRejection,
  pathEnd,
  pathStart,
  WALL_NODE_PREFIX,
  type Opening,
  type Point,
  type Project,
  type SceneGraph,
} from '../../core'
import { hitTestWalls } from './hit-test'
import { projectPointOntoWall } from './opening-geometry'
import { floorBays, floorOpenings, floorWalls } from './opening-inspector-context'
import type { PlacementRefusal } from './overlay-announce'

export interface OpeningPlacement {
  floorId: string
  hostWallId: string
  position: number
}

/**
 * The nearest drawn wall within tolerance and the along-wall position under `world`, or null. A
 * facet of a bay hosts no placed opening, because its windows are settings of the bay.
 */
export function placeOpeningTarget(
  scene: SceneGraph,
  world: Point,
  tolerance: number,
): OpeningPlacement | null {
  const drawnWalls = scene.walls.filter((wall) => wall.hostWallId === undefined)
  const hitId = hitTestWalls(drawnWalls, world, tolerance)
  if (hitId === null) {
    return null
  }
  const wall = drawnWalls.find((candidate) => candidate.id === hitId)
  if (wall === undefined) {
    return null
  }
  const hostWallId = hitId.startsWith(WALL_NODE_PREFIX)
    ? hitId.slice(WALL_NODE_PREFIX.length)
    : hitId
  const path = wall.path
  const start = pathStart(path)
  const end = pathEnd(path)
  const length = distance(start, end)
  const position = Math.max(0, Math.min(projectPointOntoWall(start, end, world), length))
  return { floorId: wall.floorId, hostWallId, position }
}

/** A new opening of the type at the target, slid along the wall so that both jambs stay on it. */
export function openingAtTarget(
  project: Project,
  { floorId, hostWallId, position }: OpeningPlacement,
  type: string,
): Opening {
  const opening = createOpening({ type, hostWallId, position })
  return keptOnHostWall(opening, floorWalls(project, floorId))
}

/**
 * What keeps `opening` from standing where it is on `floorId`, an opening or a drawn bay already
 * on the same wall, or null. Every placement path asks this before it dispatches, so that a refused
 * press shows its reason and selects nothing. The place-opening command refuses the same openings.
 */
export function placementOverlap(
  project: Project,
  floorId: string,
  opening: Opening,
): PlacementRefusal | null {
  const rejection = openingOverlapRejection(
    opening,
    floorOpenings(project, floorId),
    floorBays(project, floorId),
  )
  if (rejection === null) return null
  return rejection.detail.openingIds.length > 0 ? 'opening-overlap' : 'bay-overlap'
}

/** Whether `opening` would overlap an opening or a drawn bay already on its wall. */
export function placementWouldOverlap(
  project: Project,
  floorId: string,
  opening: Opening,
): boolean {
  return placementOverlap(project, floorId, opening) !== null
}
