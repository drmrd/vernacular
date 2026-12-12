import type { OpeningSceneNode } from '../../core'
import { buildOpeningFill } from '../scene/opening-fill-builder'
import type { ElementBuilder } from './element-builder'
import { perNodeBuilder } from './per-node-builder'

export const openingBuilder: ElementBuilder<OpeningSceneNode> = perNodeBuilder<OpeningSceneNode>({
  kind: 'opening',
  build: (node, context) => buildOpeningFill(node, context.materials),
})
