import type { ElementHitFields } from '../elements/element-hit'
import { requiredPlanBounds } from '../geometry/plan-bounds'
import { hitInsidePolygon, polygonCrossesBounds } from '../geometry/plan-hit'
import type { StairSceneNode } from './scene-graph'
import { stairFootprintCorners } from './stair-footprint'

export const STAIR_HIT_PRIORITY = 400

export const stairHit: ElementHitFields<StairSceneNode> = {
  hitPriority: STAIR_HIT_PRIORITY,
  bounds: (node) => requiredPlanBounds(stairFootprintCorners(node)),
  hitTest: (node, point) => hitInsidePolygon(point, stairFootprintCorners(node)),
  crossesRect: (node, rect) => polygonCrossesBounds(stairFootprintCorners(node), rect),
}
