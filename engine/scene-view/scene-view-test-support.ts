import * as THREE from 'three'
import { vi } from 'vitest'

import {
  colorFromHex,
  FLOOR_NODE_PREFIX,
  surfaceKey,
  tiledImageTreatment,
  type ElementSceneNode,
  type FurnitureSceneNode,
  type SceneGraph,
  type SceneNode,
} from '../../core'
import { sceneGraph, sceneNode } from '../../core/scene/scene-node-test-support'
import type { SurfaceImages } from '../materials/surface-image'
import { isGroundPlane } from '../scene/ground-plane'
import { BUILTIN_ELEMENT_BUILDERS } from './builtin-builders'
import type { ElementBuilder } from './element-builder'
import { createElementBuilderRegistry } from './element-builder-registry'
import { chairNode } from './element-builder-test-support'
import { perNodeBuilder } from './per-node-builder'
import { createSceneView, type SceneView, type SceneViewInput } from './scene-view'

export const GROUND_FLOOR_ID = 'g'
export const UPPER_FLOOR_ID = 'u'
export const UPPER_ELEVATION_MM = 2700

const MARKER_SIDE_MM = 100

export function floorNode(id: string, elevation: number): SceneNode {
  return { id: `${FLOOR_NODE_PREFIX}${id}`, kind: 'floor', name: id, elevation }
}

/** A node of the test kind `marker`, whose element key is `marker:<id>`. */
export function markerNode(id: string, floorId = GROUND_FLOOR_ID): ElementSceneNode {
  return sceneNode<ElementSceneNode>({ id: `marker:${id}`, kind: 'marker', floorId })
}

/** The chair of the builder fixtures on another floor, under the id `furniture:chair-<floorId>`. */
export function chairOn(floorId: string): FurnitureSceneNode {
  return sceneNode<FurnitureSceneNode>({
    ...chairNode(),
    id: `furniture:chair-${floorId}`,
    floorId,
  })
}

export function graphOf(
  floors: SceneNode[],
  parts: Omit<NonNullable<Parameters<typeof sceneGraph>[0]>, 'nodes'> = {},
): SceneGraph {
  return sceneGraph({ ...parts, nodes: floors })
}

export function inputOf(
  graph: SceneGraph,
  overrides: Partial<SceneViewInput> = {},
): SceneViewInput {
  return { graph, edgeOverlay: false, showRoof: true, ...overrides }
}

function markerMesh(): THREE.Mesh {
  return new THREE.Mesh(
    new THREE.BoxGeometry(MARKER_SIDE_MM, MARKER_SIDE_MM, MARKER_SIDE_MM),
    new THREE.MeshBasicMaterial(),
  )
}

/** A per-node builder for `marker` that builds a plain mesh and counts its calls. */
export function markerBuilder(make: () => THREE.Object3D = markerMesh) {
  const build = vi.fn(() => make())
  return { build, builder: perNodeBuilder<ElementSceneNode>({ kind: 'marker', build }) }
}

/** The built-in builders plus the given extra ones. */
export function viewWith(...extra: ElementBuilder[]): SceneView {
  return createSceneView({
    builders: createElementBuilderRegistry([...BUILTIN_ELEMENT_BUILDERS.builders, ...extra]),
  })
}

/** The floor groups of a scene root, in order: every child but the ground plane. */
export function floorGroups(root: THREE.Object3D): THREE.Object3D[] {
  return root.children.filter((child) => !isGroundPlane(child))
}

export function floorGroupOf(root: THREE.Object3D, floorId: string): THREE.Object3D {
  const group = root.children.find((child) => child.name === `${FLOOR_NODE_PREFIX}${floorId}`)
  if (group === undefined) throw new Error(`expected a group for floor ${floorId}`)
  return group
}

/** The outermost objects under `parent` that a builder built, found by their `userData.element`. */
export function builtObjects(parent: THREE.Object3D): THREE.Object3D[] {
  return parent.children.flatMap((child) =>
    child.userData.element === undefined ? builtObjects(child) : [child],
  )
}

export function builtObjectFor(
  root: THREE.Object3D,
  element: { kind: string; id: string },
): THREE.Object3D | undefined {
  return builtObjects(root).find(
    (object) =>
      object.userData.element.kind === element.kind && object.userData.element.id === element.id,
  )
}

export function edgeLineCount(object: THREE.Object3D): number {
  return object.children.filter((child) => child instanceof THREE.Line).length
}

export function onlyGroundPlane(root: THREE.Object3D): THREE.Object3D {
  const planes = root.children.filter(isGroundPlane)
  const [plane] = planes
  if (planes.length !== 1 || plane === undefined) {
    throw new Error(`expected one ground plane, got ${planes.length}`)
  }
  return plane
}

/**
 * The images with a tiled-image paint entry for each surface that has one. A project gets every
 * image from such an entry, and an outdoor wall face draws only a surface that has an entry.
 */
export function withPaintEntries(images: SurfaceImages) {
  const entry = tiledImageTreatment(
    { scope: 'user', contentHash: 'tile-hash' },
    { tint: colorFromHex('#999999') },
  )
  const paint = Object.fromEntries(Object.keys(images).map((key) => [key, entry]))
  return { images, paint }
}

const TILE_MM = 2000

/** Surface images that put one texture on both faces of the wall with the given raw id. */
export function imagesOnWall(rawWallId: string, texture: THREE.Texture): SurfaceImages {
  const image = {
    appearance: { texture, tileSize: { width: TILE_MM, height: TILE_MM } },
    rotationDeg: 0,
  }
  return {
    [surfaceKey({ kind: 'wall-face', wallId: rawWallId, side: 'left' })]: image,
    [surfaceKey({ kind: 'wall-face', wallId: rawWallId, side: 'right' })]: image,
  }
}

/** Whether some mesh under `root` draws a material whose map is the texture. */
export function drawsTexture(root: THREE.Object3D, texture: THREE.Texture): boolean {
  let drawn = false
  root.traverse((object) => {
    if (!(object instanceof THREE.Mesh)) return
    const materials: THREE.Material[] = Array.isArray(object.material)
      ? object.material
      : [object.material]
    if (materials.some((material) => (material as { map?: unknown }).map === texture)) drawn = true
  })
  return drawn
}
