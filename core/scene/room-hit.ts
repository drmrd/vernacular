import type { ElementHitFields } from '../elements/element-hit'
import { requiredPlanBounds } from '../geometry/plan-bounds'
import { boundsInsidePolygon, hitInsidePolygon, polygonCrossesBounds } from '../geometry/plan-hit'
import { pointInPolygon } from '../geometry/polygon'
import type { RoomSceneNode } from './scene-graph'

export const ROOM_HIT_PRIORITY = 200

export const roomHit: ElementHitFields<RoomSceneNode> = {
  hitPriority: ROOM_HIT_PRIORITY,
  bounds: (node) => requiredPlanBounds(node.polygon),
  hitTest: (node, point) => {
    const inHole = (node.holes ?? []).some((hole) => pointInPolygon(point, hole))
    return inHole ? null : hitInsidePolygon(point, node.polygon)
  },
  crossesRect: (node, rect) =>
    polygonCrossesBounds(node.polygon, rect) &&
    !(node.holes ?? []).some((hole) => boundsInsidePolygon(rect, hole)),
}
