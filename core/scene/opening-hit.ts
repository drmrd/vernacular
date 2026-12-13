import type { ElementHitFields } from '../elements/element-hit'
import { requiredPlanBounds } from '../geometry/plan-bounds'
import { hitInsidePolygon, polygonCrossesBounds } from '../geometry/plan-hit'
import type { Point } from '../model/types'
import { openingFootprint } from '../topology/openings'
import type { OpeningSceneNode } from './scene-graph'

export const OPENING_HIT_PRIORITY = 900

function footprint(node: OpeningSceneNode): Point[] {
  return openingFootprint(node.center, node.along, node.normal, node.width, node.hostThickness)
}

export const openingHit: ElementHitFields<OpeningSceneNode> = {
  hitPriority: OPENING_HIT_PRIORITY,
  bounds: (node) => requiredPlanBounds(footprint(node)),
  hitTest: (node, point) => hitInsidePolygon(point, footprint(node)),
  crossesRect: (node, rect) => polygonCrossesBounds(footprint(node), rect),
}
