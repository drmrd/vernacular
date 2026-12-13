import { segmentHitFields, type ElementHitFields } from '../elements/element-hit'
import type { DimensionSceneNode } from './scene-graph'

export const DIMENSION_HIT_PRIORITY = 600

export const dimensionHit: ElementHitFields<DimensionSceneNode> = {
  hitPriority: DIMENSION_HIT_PRIORITY,
  ...segmentHitFields((node) => [[node.start, node.end]]),
}
