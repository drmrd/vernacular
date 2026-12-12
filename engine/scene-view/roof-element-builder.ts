import { ROOF_KIND_ID, type RoofSceneNode } from '../../core'
import { buildRoofPlanes } from '../scene/roof-builder'
import type { ElementBuilder } from './element-builder'
import { perNodeBuilder } from './per-node-builder'

export const roofBuilder: ElementBuilder<RoofSceneNode> = perNodeBuilder<RoofSceneNode>({
  kind: ROOF_KIND_ID,
  build: (node, context) => buildRoofPlanes(node, context.materials, context.paint),
  top: (node) => node.top,
})
