import { segmentHitFields, type ElementHitFields } from '../elements/element-hit'
import { pathEnd, pathStart } from '../geometry/wall-path'
import type { WallSceneNode } from './scene-graph'

export const WALL_HIT_PRIORITY = 700

export const wallHit: ElementHitFields<WallSceneNode> = {
  hitPriority: WALL_HIT_PRIORITY,
  ...segmentHitFields((node) => [[pathStart(node.path), pathEnd(node.path)]]),
}
