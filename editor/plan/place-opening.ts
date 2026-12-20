import {
  distance,
  openingWouldOverlap,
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
import { floorBays, floorOpenings } from './opening-inspector-context'

export interface OpeningPlacement {
  floorId: string
  hostWallId: string
  position: number
}

/** The nearest wall within tolerance and the along-wall position under `world`, or null. */
export function placeOpeningTarget(
  scene: SceneGraph,
  world: Point,
  tolerance: number,
): OpeningPlacement | null {
  const hitId = hitTestWalls(scene.walls, world, tolerance)
  if (hitId === null) {
    return null
  }
  const wall = scene.walls.find((candidate) => candidate.id === hitId)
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

/**
 * Whether placing `opening` on `floorId` would overlap an opening or a drawn bay
 * already on the same wall. Every placement path asks this before it dispatches, because the
 * place-opening command does not check.
 */
export function placementWouldOverlap(
  project: Project,
  floorId: string,
  opening: Opening,
): boolean {
  return openingWouldOverlap(opening, floorOpenings(project, floorId), floorBays(project, floorId))
}
