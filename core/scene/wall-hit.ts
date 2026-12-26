import type { ElementHitFields } from '../elements/element-hit'
import { requiredPlanBounds } from '../geometry/plan-bounds'
import { hitNearSegments, polygonCrossesBounds } from '../geometry/plan-hit'
import { dot, subtract } from '../geometry/vector'
import {
  normalAlong,
  offsetPath,
  pathBounds,
  pathEnd,
  pathLength,
  pathStart,
  subPath,
  tangentAlong,
} from '../geometry/wall-path'
import type { Point } from '../model/types'
import { effectiveWallThickness } from './construction-profile'
import type { WallSceneNode } from './scene-graph'

export const WALL_HIT_PRIORITY = 700

function halfThickness(node: WallSceneNode): number {
  return effectiveWallThickness(node) / 2
}

/** The corners of the body, `pastEnds` longer at each end. A wall of no length gives its point. */
function bodyOutline(node: WallSceneNode, pastEnds: number): Point[] {
  const { path } = node
  const length = pathLength(path)
  if (length === 0) return [pathStart(path)]
  const reached = subPath(path, -pastEnds, length + pastEnds)
  const left = offsetPath(reached, halfThickness(node))
  const right = offsetPath(reached, -halfThickness(node))
  return [pathStart(left), pathEnd(left), pathEnd(right), pathStart(right)]
}

/** Millimeters from the point past the nearer end and the nearer face, negative within them. */
function distancesPastBody(node: WallSceneNode, point: Point): { end: number; face: number } {
  const { path } = node
  const fromStart = subtract(point, pathStart(path))
  const along = dot(fromStart, tangentAlong(path, 0))
  const across = dot(fromStart, normalAlong(path, 0))
  return {
    end: Math.max(-along, along - pathLength(path)),
    face: Math.abs(across) - halfThickness(node),
  }
}

/**
 * Millimeters from the point to the body of the wall, 0 between its faces and its two ends. A point
 * between the lines of the faces also hits up to half the thickness past each end, at its distance
 * past that end, so the wall under a point wins over the next one in line. Elsewhere only a point
 * within `tolerance` of the centerline hits, so a thin wall stays easy to pick; any other point
 * gives `null`. A wall of no length has no body and is measured from its point.
 */
export function distanceToWallBody(
  node: WallSceneNode,
  point: Point,
  tolerance: number,
): number | null {
  const { path } = node
  const toCenterline = hitNearSegments(point, [[pathStart(path), pathEnd(path)]], tolerance)
  if (pathLength(path) === 0) return toCenterline
  const past = distancesPastBody(node, point)
  const inLengthenedBody = past.end <= halfThickness(node) && past.face <= 0
  if (!inLengthenedBody && toCenterline === null) return null
  return Math.hypot(Math.max(0, past.end), Math.max(0, past.face))
}

/**
 * Millimeters from the point past the nearer end of the wall, negative within its ends. It decides
 * between two walls that hold the point: the line of a wall that meets another one starts inside
 * the body of that other wall, which goes on past the point. A wall of no length gives 0.
 */
export function distancePastWallEnd(node: WallSceneNode, point: Point): number {
  return pathLength(node.path) === 0 ? 0 : distancesPastBody(node, point).end
}

export const wallHit: ElementHitFields<WallSceneNode> = {
  hitPriority: WALL_HIT_PRIORITY,
  bounds: (node) => pathBounds(node.path),
  hitBounds: (node) => requiredPlanBounds(bodyOutline(node, halfThickness(node))),
  hitTest: distanceToWallBody,
  distancePastEnd: distancePastWallEnd,
  crossesRect: (node, rect) => polygonCrossesBounds(bodyOutline(node, 0), rect),
}
