import type { ElementHitFields } from '../elements/element-hit'
import { requiredPlanBounds } from '../geometry/plan-bounds'
import { hitInsidePolygon, polygonCrossesBounds } from '../geometry/plan-hit'
import type { UnderlaySceneNode } from './scene-graph'
import { underlayTracePoints } from './underlay-trace-points'

export const UNDERLAY_HIT_PRIORITY = 100

export const underlayHit: ElementHitFields<UnderlaySceneNode> = {
  hitPriority: UNDERLAY_HIT_PRIORITY,
  bounds: (node) => requiredPlanBounds(underlayTracePoints(node)),
  hitTest: (node, point) =>
    node.visible ? hitInsidePolygon(point, underlayTracePoints(node)) : null,
  crossesRect: (node, rect) =>
    node.visible && polygonCrossesBounds(underlayTracePoints(node), rect),
}
