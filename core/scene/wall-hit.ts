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

/** Millimeters from the point to the body of a wall that has a length, 0 inside the body. */
function distanceOutsideBody(node: WallSceneNode, point: Point): number {
  const { path } = node
  const half = halfThickness(node)
  const fromStart = subtract(point, pathStart(path))
  const along = dot(fromStart, tangentAlong(path, 0))
  const across = dot(fromStart, normalAlong(path, 0))
  const pastEnd = Math.max(-along, along - pathLength(path)) - half
  const pastFace = Math.abs(across) - half
  return Math.hypot(Math.max(0, pastEnd), Math.max(0, pastFace))
}

/**
 * Millimeters from the point to the body of the wall: 0 between its faces and up to half its
 * thickness past each end. Outside the body only a point within `tolerance` of the centerline
 * hits, so a thin wall stays easy to pick; any other point gives `null`. A wall of no length has
 * no body and is measured from its point.
 */
export function distanceToWallBody(
  node: WallSceneNode,
  point: Point,
  tolerance: number,
): number | null {
  const { path } = node
  const toCenterline = hitNearSegments(point, [[pathStart(path), pathEnd(path)]], tolerance)
  if (pathLength(path) === 0) return toCenterline
  const toBody = distanceOutsideBody(node, point)
  return toBody === 0 || toCenterline !== null ? toBody : null
}

export const wallHit: ElementHitFields<WallSceneNode> = {
  hitPriority: WALL_HIT_PRIORITY,
  bounds: (node) => pathBounds(node.path),
  hitBounds: (node) => requiredPlanBounds(bodyOutline(node, halfThickness(node))),
  hitTest: distanceToWallBody,
  crossesRect: (node, rect) => polygonCrossesBounds(bodyOutline(node, 0), rect),
}
