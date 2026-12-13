import type { ElementHitFields } from '../elements/element-hit'
import { requiredPlanBounds } from '../geometry/plan-bounds'
import { hitInsidePolygon, polygonCrossesBounds } from '../geometry/plan-hit'
import type { ChimneySceneNode } from './chimney-scene-node'

export const CHIMNEY_HIT_PRIORITY = 800

export const chimneyHit: ElementHitFields<ChimneySceneNode> = {
  hitPriority: CHIMNEY_HIT_PRIORITY,
  bounds: (node) => requiredPlanBounds(node.corners),
  hitTest: (node, point) => hitInsidePolygon(point, node.corners),
  crossesRect: (node, rect) => polygonCrossesBounds(node.corners, rect),
}
