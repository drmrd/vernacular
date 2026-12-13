import { polygonHitFields, type ElementHitFields } from '../elements/element-hit'
import type { FurnitureSceneNode } from './scene-graph'

export const FURNITURE_HIT_PRIORITY = 1000

export const furnitureHit: ElementHitFields<FurnitureSceneNode> = {
  hitPriority: FURNITURE_HIT_PRIORITY,
  ...polygonHitFields((node) => node.footprintCorners),
}
