import { ordinalWithinKey, type ElementLabel } from '../elements/element-label'
import { humanizeElementTypeId } from '../registries/element-type-label'
import type { StairSceneNode } from './scene-graph'

export const stairLabel: ElementLabel<StairSceneNode> = (node, index, context) =>
  `${humanizeElementTypeId(node.runType)} Stair ${ordinalWithinKey(context.siblings, index, (stair) => stair.runType)}`
