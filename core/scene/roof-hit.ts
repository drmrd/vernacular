import { requiredPlanBounds } from '../geometry/plan-bounds'
import { segmentHitFields, type ElementHitFields } from '../elements/element-hit'
import type { Point } from '../model/types'
import type { RoofSceneNode } from './roof-scene-node'

export const ROOF_HIT_PRIORITY = 500

const lineHit = segmentHitFields<RoofSceneNode>((node) =>
  node.lines.map((line) => [line.from, line.to] as const),
)

/** The lines' ends, or the footprint's corners for a roof that other roofs cover and that has no lines. */
export function roofPlanPoints(node: RoofSceneNode): readonly Point[] {
  return node.lines.length > 0 ? node.lines.flatMap((line) => [line.from, line.to]) : node.footprint
}

export const roofHit: ElementHitFields<RoofSceneNode> = {
  hitPriority: ROOF_HIT_PRIORITY,
  ...lineHit,
  bounds: (node) => requiredPlanBounds(roofPlanPoints(node)),
}
