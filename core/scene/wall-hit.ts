import { segmentHitFields, type ElementHitFields } from '../elements/element-hit'
import { expandBounds } from '../geometry/plan-bounds'
import { distanceToSegment } from '../geometry/segment'
import { pathEnd, pathLength, pathStart, projectOntoPath } from '../geometry/wall-path'
import type { Point } from '../model/types'
import { effectiveWallThickness } from './construction-profile'
import type { WallSceneNode } from './scene-graph'

export const WALL_HIT_PRIORITY = 700

const HALF = 0.5

function halfThickness(node: WallSceneNode): number {
  return effectiveWallThickness(node) * HALF
}

/** True between the faces of the wall and up to half a thickness past each end. */
function isOnBody(node: WallSceneNode, point: Point, toCenterline: number): boolean {
  // A wall of no length has no direction, so it has no faces.
  if (pathLength(node.path) === 0) {
    return false
  }
  const { offset } = projectOntoPath(node.path, point)
  const half = halfThickness(node)
  const pastEndSquared = toCenterline ** 2 - offset ** 2
  return Math.abs(offset) <= half && pastEndSquared <= half ** 2
}

/**
 * 0 on the body of the wall; elsewhere the distance to its centerline when that is within
 * `tolerance`; otherwise `null`.
 */
export function distanceToWallBody(
  node: WallSceneNode,
  point: Point,
  tolerance: number,
): number | null {
  const toCenterline = distanceToSegment(point, pathStart(node.path), pathEnd(node.path))
  if (isOnBody(node, point, toCenterline)) {
    return 0
  }
  return toCenterline <= tolerance ? toCenterline : null
}

const centerlineHit = segmentHitFields<WallSceneNode>((node) => [
  [pathStart(node.path), pathEnd(node.path)],
])

export const wallHit: ElementHitFields<WallSceneNode> = {
  hitPriority: WALL_HIT_PRIORITY,
  ...centerlineHit,
  // A corner of the body lies this far from the end of the centerline, whichever way the wall runs.
  hitBounds: (node) => expandBounds(centerlineHit.bounds(node), halfThickness(node) * Math.SQRT2),
  hitTest: distanceToWallBody,
}
