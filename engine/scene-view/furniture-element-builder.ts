import type * as THREE from 'three'

import type { FurnitureSceneNode } from '../../core'
import type { SurfaceRole } from '../materials/material-provider'
import { buildFurnitureMassing } from '../scene/furniture-builder'
import { buildFurnitureModelGroup } from '../scene/furniture-model'
import { SKIP_EDGE_OVERLAY, type ElementBuilder, type FloorBuildContext } from './element-builder'
import { perNodeBuilder } from './per-node-builder'

type FurnitureModel = Parameters<typeof buildFurnitureModelGroup>[0]

export interface FurnitureModelLookup {
  get(
    contentHash: string,
  ): { status: 'loading' | 'ready' | 'failed'; template?: FurnitureModel } | undefined
}

type FurnitureLookupEntry = ReturnType<FurnitureModelLookup['get']>

/** Which furniture appearance a sub-group was built as: a ready mesh, the failed box, the loading box, or the plain box. */
export type FurnitureBuildKind = 'mesh' | 'failedBox' | 'loadingBox' | 'box'

/**
 * Whether a lookup entry yields a ready model. The single source of "this entry builds a mesh":
 * the furnitureBuildKind helper and the mesh-vs-box build branch both call it, and as a type
 * guard it narrows entry.template so the build can clone it without a separate undefined check.
 */
export function providesReadyModel(
  entry: FurnitureLookupEntry,
): entry is { status: 'ready'; template: FurnitureModel } {
  return entry?.status === 'ready' && entry.template !== undefined
}

/**
 * Which appearance a lookup entry calls for: a ready model yields a mesh, a failed load yields the
 * failed box, a loading entry yields the loading box, and a missing entry yields the plain box. This
 * single decision feeds both the build branch and the reuse key, so a loading box, a failed box, and
 * a plain box carry distinct keys.
 */
export function furnitureBuildKind(entry: FurnitureLookupEntry): FurnitureBuildKind {
  if (providesReadyModel(entry)) return 'mesh'
  if (entry?.status === 'failed') return 'failedBox'
  if (entry?.status === 'loading') return 'loadingBox'
  return 'box'
}

const MASSING_ROLES: Record<Exclude<FurnitureBuildKind, 'mesh'>, SurfaceRole> = {
  failedBox: 'furnitureFailed',
  loadingBox: 'furnitureLoading',
  box: 'furniture',
}

const builtKinds = new WeakMap<FurnitureSceneNode, FurnitureBuildKind>()

function lookupEntry(node: FurnitureSceneNode, models: FurnitureModelLookup | undefined) {
  return models?.get(node.assetRef.contentHash)
}

function buildFurniture(node: FurnitureSceneNode, context: FloorBuildContext): THREE.Object3D {
  const entry = lookupEntry(node, context.models)
  const kind = furnitureBuildKind(entry)
  builtKinds.set(node, kind)
  if (providesReadyModel(entry)) {
    const group = buildFurnitureModelGroup(entry.template.clone(true), node)
    group.userData[SKIP_EDGE_OVERLAY] = true
    return group
  }
  return buildFurnitureMassing(
    node,
    context.materials,
    MASSING_ROLES[kind as keyof typeof MASSING_ROLES],
  )
}

export const furnitureBuilder: ElementBuilder<FurnitureSceneNode> =
  perNodeBuilder<FurnitureSceneNode>({
    kind: 'furniture',
    build: buildFurniture,
    same: (previous, next, context) =>
      previous === next &&
      builtKinds.get(previous) === furnitureBuildKind(lookupEntry(next, context.models)),
  })
