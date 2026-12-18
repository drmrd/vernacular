import { requiredPlanBounds, type PlanBounds } from '../geometry/plan-bounds'
import { segmentHitFields, type ElementHitFields } from '../elements/element-hit'
import type { RoofSceneNode } from './roof-scene-node'

export const ROOF_HIT_PRIORITY = 500

const lineHit = segmentHitFields<RoofSceneNode>((node) =>
  node.lines.map((line) => [line.from, line.to] as const),
)

/** The lines' box, or the footprint's for a roof that other roofs cover and that has no lines. */
function roofBounds(node: RoofSceneNode): PlanBounds {
  return node.lines.length > 0 ? lineHit.bounds(node) : requiredPlanBounds(node.footprint)
}

export const roofHit: ElementHitFields<RoofSceneNode> = {
  hitPriority: ROOF_HIT_PRIORITY,
  ...lineHit,
  bounds: roofBounds,
}
