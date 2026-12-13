import type { ElementHitFields } from '../elements/element-hit'
import { requiredPlanBounds } from '../geometry/plan-bounds'
import { hitNearSegments, segmentCrossesBounds } from '../geometry/plan-hit'
import { pathEnd, pathStart } from '../geometry/wall-path'
import type { Point } from '../model/types'
import type { WallSceneNode } from './scene-graph'

export const WALL_HIT_PRIORITY = 700

function centerline(node: WallSceneNode): readonly [Point, Point] {
  return [pathStart(node.path), pathEnd(node.path)]
}

export const wallHit: ElementHitFields<WallSceneNode> = {
  hitPriority: WALL_HIT_PRIORITY,
  bounds: (node) => requiredPlanBounds([...centerline(node)]),
  hitTest: (node, point, tolerance) => hitNearSegments(point, [centerline(node)], tolerance),
  crossesRect: (node, rect) => segmentCrossesBounds(...centerline(node), rect),
}
