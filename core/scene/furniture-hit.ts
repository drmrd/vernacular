import type { ElementHitFields } from '../elements/element-hit'
import { requiredPlanBounds } from '../geometry/plan-bounds'
import { hitInsidePolygon, polygonCrossesBounds } from '../geometry/plan-hit'
import type { FurnitureSceneNode } from './scene-graph'

export const FURNITURE_HIT_PRIORITY = 1000

export const furnitureHit: ElementHitFields<FurnitureSceneNode> = {
  hitPriority: FURNITURE_HIT_PRIORITY,
  bounds: (node) => requiredPlanBounds(node.footprintCorners),
  hitTest: (node, point) => hitInsidePolygon(point, node.footprintCorners),
  crossesRect: (node, rect) => polygonCrossesBounds(node.footprintCorners, rect),
}
