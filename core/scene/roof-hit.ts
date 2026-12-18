import { requiredPlanBounds } from '../geometry/plan-bounds'
import { segmentHitFields, type ElementHitFields } from '../elements/element-hit'
import { roofBoundingPoints, type RoofSceneNode } from './roof-scene-node'

export const ROOF_HIT_PRIORITY = 500

const lineHit = segmentHitFields<RoofSceneNode>((node) =>
  node.lines.map((line) => [line.from, line.to] as const),
)

export const roofHit: ElementHitFields<RoofSceneNode> = {
  hitPriority: ROOF_HIT_PRIORITY,
  ...lineHit,
  bounds: (node) => requiredPlanBounds(roofBoundingPoints(node)),
}
