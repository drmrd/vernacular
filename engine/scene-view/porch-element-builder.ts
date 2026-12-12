import * as THREE from 'three'

import { PORCH_KIND_ID, type PorchSceneNode } from '../../core'
import { buildPorchCover } from '../scene/porch-cover-builder'
import { buildPorchDeck } from '../scene/porch-deck-builder'
import { buildPorchRailing } from '../scene/porch-railing-builder'
import { buildPorchSteps } from '../scene/porch-steps-builder'
import { buildPorchSupports } from '../scene/porch-support-builder'
import type { ElementBuilder } from './element-builder'
import { perNodeBuilder } from './per-node-builder'

export const porchBuilder: ElementBuilder<PorchSceneNode> = perNodeBuilder<PorchSceneNode>({
  kind: PORCH_KIND_ID,
  build: (node, context) =>
    new THREE.Group().add(
      buildPorchDeck(node, context.materials),
      buildPorchSupports(node, context.materials),
      buildPorchRailing(node, context.materials),
      buildPorchSteps(node, context.materials),
      buildPorchCover(node, context.materials, context.paint),
    ),
  top: (node) => node.top,
})
