import type { ElementHitFields } from '../elements/element-hit'
import { requiredPlanBounds } from '../geometry/plan-bounds'
import { hitNearSegments, segmentCrossesBounds } from '../geometry/plan-hit'
import { pathEnd, pathStart } from '../geometry/wall-path'
import type { WallSceneNode } from './scene-graph'

export const WALL_HIT_PRIORITY = 700

export const wallHit: ElementHitFields<WallSceneNode> = {
  hitPriority: WALL_HIT_PRIORITY,
  bounds: (node) => requiredPlanBounds([pathStart(node.path), pathEnd(node.path)]),
  hitTest: (node, point, tolerance) =>
    hitNearSegments(point, [[pathStart(node.path), pathEnd(node.path)]], tolerance),
  crossesRect: (node, rect) => segmentCrossesBounds(pathStart(node.path), pathEnd(node.path), rect),
}
