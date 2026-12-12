import type * as THREE from 'three'

import type { FurnitureSceneNode } from '../../core'
import { buildFurnitureMassing } from '../scene/furniture-builder'
import { buildFurnitureModelGroup } from '../scene/furniture-model'
import { SKIP_EDGE_OVERLAY, type ElementBuilder, type FloorBuildContext } from './element-builder'
import {
  furnitureBuildKind,
  providesReadyModel,
  type FurnitureBuildKind,
  type FurnitureModelLookup,
} from './floor-build'
import { perNodeBuilder } from './per-node-builder'

const builtKinds = new WeakMap<FurnitureSceneNode, FurnitureBuildKind>()

function lookupEntry(node: FurnitureSceneNode, models: FurnitureModelLookup | undefined) {
  return models?.get(node.assetRef.contentHash)
}

function buildFurniture(node: FurnitureSceneNode, context: FloorBuildContext): THREE.Object3D {
  const entry = lookupEntry(node, context.models)
  builtKinds.set(node, furnitureBuildKind(entry))
  if (providesReadyModel(entry)) {
    const group = buildFurnitureModelGroup(entry.template.clone(true), node)
    group.userData[SKIP_EDGE_OVERLAY] = true
    return group
  }
  if (entry?.status === 'failed') {
    return buildFurnitureMassing(node, context.materials, 'furnitureFailed')
  }
  if (entry?.status === 'loading') {
    return buildFurnitureMassing(node, context.materials, 'furnitureLoading')
  }
  return buildFurnitureMassing(node, context.materials, 'furniture')
}

export const furnitureBuilder: ElementBuilder<FurnitureSceneNode> =
  perNodeBuilder<FurnitureSceneNode>({
    kind: 'furniture',
    build: buildFurniture,
    same: (previous, next, context) =>
      previous === next &&
      builtKinds.get(previous) === furnitureBuildKind(lookupEntry(next, context.models)),
  })
