import type { ElementHitFields } from '../elements/element-hit'
import { requiredPlanBounds } from '../geometry/plan-bounds'
import { hitNearSegments, segmentCrossesBounds } from '../geometry/plan-hit'
import type { RoofSceneNode } from './roof-scene-node'

export const ROOF_HIT_PRIORITY = 500

export const roofHit: ElementHitFields<RoofSceneNode> = {
  hitPriority: ROOF_HIT_PRIORITY,
  bounds: (node) => requiredPlanBounds(node.lines.flatMap((line) => [line.from, line.to])),
  hitTest: (node, point, tolerance) =>
    hitNearSegments(
      point,
      node.lines.map((line) => [line.from, line.to] as const),
      tolerance,
    ),
  crossesRect: (node, rect) =>
    node.lines.some((line) => segmentCrossesBounds(line.from, line.to, rect)),
}
