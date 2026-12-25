import * as THREE from 'three'

import { PORCH_KIND_ID, type PorchSceneNode } from '../../core'
import { buildPorchCover } from '../scene/porch-cover-builder'
import { buildPorchDeck } from '../scene/porch-deck-builder'
import { buildPorchRailing } from '../scene/porch-railing-builder'
import { buildPorchSteps } from '../scene/porch-steps-builder'
import { buildPorchSupports } from '../scene/porch-support-builder'
import { ROOF_COVER, type ElementBuilder } from './element-builder'
import { perNodeBuilder } from './per-node-builder'

export const porchBuilder: ElementBuilder<PorchSceneNode> = perNodeBuilder<PorchSceneNode>({
  kind: PORCH_KIND_ID,
  build: (node, context) => {
    const cover = buildPorchCover(node, context.materials, context.paint)
    cover.userData[ROOF_COVER] = true
    return new THREE.Group().add(
      buildPorchDeck(node, context.materials, context.paint),
      buildPorchSupports(node, context.materials),
      buildPorchRailing(node, context.materials),
      buildPorchSteps(node, context.materials, context.paint),
      cover,
    )
  },
  top: (node) => node.top,
  uncoveredTop: (node) => node.partsTop,
})
