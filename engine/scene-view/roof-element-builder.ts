import * as THREE from 'three'

import { ROOF_KIND_ID, type RoofSceneNode } from '../../core'
import { buildRoofPlanes } from '../scene/roof-builder'
import { buildGableWalls } from '../scene/roof-gable-builder'
import { buildRoofGutters } from '../scene/roof-gutter-builder'
import { buildRoofTrim } from '../scene/roof-trim-builder'
import { ROOF_COVER, type ElementBuilder } from './element-builder'
import { perNodeBuilder } from './per-node-builder'

export const roofBuilder: ElementBuilder<RoofSceneNode> = perNodeBuilder<RoofSceneNode>({
  kind: ROOF_KIND_ID,
  build: (node, context) => {
    const roof = new THREE.Group().add(
      buildRoofPlanes(node, context.materials, context.paint),
      buildGableWalls(node, context.materials, context.paint),
      buildRoofTrim(node, context.materials),
    )
    const gutters = buildRoofGutters(node, context.materials)
    if (gutters.children.length > 0) roof.add(gutters)
    roof.userData[ROOF_COVER] = true
    return roof
  },
  top: (node) => node.top,
  // The whole roof group is the cover, so nothing of it rises when the cover is detached.
  uncoveredTop: () => 0,
})
