import * as THREE from 'three'
import type { FurnitureFit, FurnitureSceneNode, Point } from '../../core'
import { elementKey, planToWorld } from '../../core'
import { parseGltfBytes } from '../loaders/gltf-loader'
import { bakeRestPose } from './bake-rest-pose'
import { disposeObject, markObjectHeld } from './dispose-object'
import { markShadowCasters } from './shadow-casters'

/** The error a furniture model parse rejects with when the model has no usable geometry. */
export class UnusableFurnitureModelError extends Error {
  constructor() {
    super('The furniture model has no usable geometry')
    this.name = 'UnusableFurnitureModelError'
  }
}

/**
 * Parses GLB or glTF bytes into a Three.js object, with every rigged mesh fixed in the pose of
 * its file. Rejects on any loader error, and rejects with UnusableFurnitureModelError when the
 * parsed model has no usable geometry, after it frees what the parse built. The model cache then
 * settles the entry to `failed`, so every instance of the asset shows the failed box.
 */
export async function parseFurnitureModel(bytes: Uint8Array): Promise<THREE.Object3D> {
  const buffer = new ArrayBuffer(bytes.byteLength)
  new Uint8Array(buffer).set(bytes)
  const model = await parseGltfBytes(buffer)
  bakeRestPose(model)
  if (!hasUsableGeometry(model)) {
    disposeObject(model)
    throw new UnusableFurnitureModelError()
  }
  markObjectHeld(model)
  return model
}

function edgeLength(a: Point, b: Point): number {
  return Math.hypot(b.x - a.x, b.y - a.y)
}

/** The world-space box of a model, or null when it is empty or flat along any axis. */
function measureUsableBox(model: THREE.Object3D): THREE.Box3 | null {
  model.updateMatrixWorld(true)
  const box = new THREE.Box3().setFromObject(model)
  if (box.isEmpty()) return null
  const size = box.getSize(new THREE.Vector3())
  return size.x !== 0 && size.y !== 0 && size.z !== 0 ? box : null
}

/**
 * Whether a parsed model can be fitted into a furniture box: its world-space bounding box is
 * not empty and has a size above zero on all three axes. A model with only empty nodes, lights,
 * or cameras has none; a model flat along one axis has a zero size.
 */
export function hasUsableGeometry(model: THREE.Object3D): boolean {
  return measureUsableBox(model) !== null
}

/** Per-axis scale for a stretch fit; the smallest axis scale on all axes for any other fit. */
function fitScale(
  size: THREE.Vector3,
  target: THREE.Vector3,
  fit: FurnitureFit | undefined,
): THREE.Vector3 {
  const perAxis = target.clone().divide(size)
  if (fit === 'stretch') return perAxis
  return new THREE.Vector3().setScalar(Math.min(perAxis.x, perAxis.y, perAxis.z))
}

/**
 * Fits a parsed model into a furniture node's footprint and height. Scales uniformly to fit
 * inside the box, or on each axis to fill it when the node's fit is stretch; centers on the
 * footprint center in plan, anchors the model's bottom to the elevation, and rotates to the
 * footprint orientation. Returns null when the model has no usable geometry, so the caller can
 * fall back to the box.
 */
export function normalizeModelIntoBox(
  model: THREE.Object3D,
  node: FurnitureSceneNode,
): THREE.Group | null {
  const box = measureUsableBox(model)
  if (!box) return null
  const size = box.getSize(new THREE.Vector3())

  const [tl, tr, br, bl] = node.footprintCorners
  const targetWidth = edgeLength(tl, tr)
  const targetDepth = edgeLength(tl, bl)
  const targetHeight = node.height
  const scale = fitScale(size, new THREE.Vector3(targetWidth, targetHeight, targetDepth), node.fit)

  const center = box.getCenter(new THREE.Vector3())
  const footprintCenter = { x: (tl.x + br.x) / 2, y: (tl.y + br.y) / 2 }
  const rotationRadians = Math.atan2(tr.y - tl.y, tr.x - tl.x)

  // Inner wrapper recenters the model's bounding box to the origin and lifts its base to y=0.
  const inner = new THREE.Group()
  inner.position.set(-center.x, -box.min.y, -center.z)
  inner.add(model)

  // Outer wrapper scales, rotates about the vertical axis, and places it in plan.
  // The position goes through planToWorld (plan x to world X, plan north to world -Z, world Y up
  // at the elevation); a plan angle counterclockwise from +x turns the model by the same angle about Y.
  const outer = new THREE.Group()
  outer.add(inner)
  outer.scale.copy(scale)
  outer.rotation.y = rotationRadians
  const world = planToWorld(footprintCenter, node.elevationZ)
  outer.position.set(world.x, world.y, world.z)
  return outer
}

/**
 * Wraps a normalized model as a furniture sub-group that selects like the box it replaces.
 * Returns a group with no child when the model has no usable geometry (normalizeModelIntoBox
 * returned null), so the caller can decide to fall back to the box.
 */
export function buildFurnitureModelGroup(
  model: THREE.Object3D,
  node: FurnitureSceneNode,
): THREE.Group {
  const placed = normalizeModelIntoBox(model, node)
  const group = new THREE.Group()
  if (placed !== null) group.add(placed)
  group.name = node.id
  group.userData.entityId = elementKey(node.element)
  group.userData.element = node.element
  markShadowCasters(group)
  return group
}
