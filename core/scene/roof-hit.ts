import { segmentHitFields, type ElementHitFields } from '../elements/element-hit'
import type { RoofSceneNode } from './roof-scene-node'

export const ROOF_HIT_PRIORITY = 500

export const roofHit: ElementHitFields<RoofSceneNode> = {
  hitPriority: ROOF_HIT_PRIORITY,
  ...segmentHitFields((node) => node.lines.map((line) => [line.from, line.to] as const)),
}
