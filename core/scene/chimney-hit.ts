import { polygonHitFields, type ElementHitFields } from '../elements/element-hit'
import type { ChimneySceneNode } from './chimney-scene-node'

export const CHIMNEY_HIT_PRIORITY = 800

export const chimneyHit: ElementHitFields<ChimneySceneNode> = {
  hitPriority: CHIMNEY_HIT_PRIORITY,
  ...polygonHitFields((node) => node.corners),
}
