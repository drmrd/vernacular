import type { ElementHitFields } from '../elements/element-hit'
import { requiredPlanBounds } from '../geometry/plan-bounds'
import { hitNearSegments, segmentCrossesBounds } from '../geometry/plan-hit'
import type { DimensionSceneNode } from './scene-graph'

export const DIMENSION_HIT_PRIORITY = 600

export const dimensionHit: ElementHitFields<DimensionSceneNode> = {
  hitPriority: DIMENSION_HIT_PRIORITY,
  bounds: (node) => requiredPlanBounds([node.start, node.end]),
  hitTest: (node, point, tolerance) => hitNearSegments(point, [[node.start, node.end]], tolerance),
  crossesRect: (node, rect) => segmentCrossesBounds(node.start, node.end, rect),
}
