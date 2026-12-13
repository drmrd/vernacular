import type { ElementHitFields } from '../elements/element-hit'
import { requiredPlanBounds, type PlanBounds } from '../geometry/plan-bounds'
import { hitInsidePolygon, polygonCrossesBounds, segmentCrossesBounds } from '../geometry/plan-hit'
import { pointInPolygon } from '../geometry/polygon'
import type { Point } from '../model/types'
import type { RoomSceneNode } from './scene-graph'

export const ROOM_HIT_PRIORITY = 200

function rectLiesInsideRing(rect: PlanBounds, ring: readonly Point[]): boolean {
  const edgeCrossesRect = ring.some((vertex, index) => {
    const next = ring[(index + 1) % ring.length] ?? vertex
    return segmentCrossesBounds(vertex, next, rect)
  })
  return !edgeCrossesRect && pointInPolygon(rect.min, ring)
}

export const roomHit: ElementHitFields<RoomSceneNode> = {
  hitPriority: ROOM_HIT_PRIORITY,
  bounds: (node) => requiredPlanBounds(node.polygon),
  hitTest: (node, point) => {
    const inHole = (node.holes ?? []).some((hole) => pointInPolygon(point, hole))
    return inHole ? null : hitInsidePolygon(point, node.polygon)
  },
  crossesRect: (node, rect) =>
    polygonCrossesBounds(node.polygon, rect) &&
    !(node.holes ?? []).some((hole) => rectLiesInsideRing(rect, hole)),
}
