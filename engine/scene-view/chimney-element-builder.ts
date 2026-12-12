import { CHIMNEY_KIND_ID, type ChimneySceneNode } from '../../core'
import { buildChimneySegment } from '../scene/chimney-builder'
import type { ElementBuilder } from './element-builder'
import { perNodeBuilder } from './per-node-builder'

export const chimneyBuilder: ElementBuilder<ChimneySceneNode> = perNodeBuilder<ChimneySceneNode>({
  kind: CHIMNEY_KIND_ID,
  build: (node, context) => buildChimneySegment(node, context.materials),
  top: (node) => node.top,
})
