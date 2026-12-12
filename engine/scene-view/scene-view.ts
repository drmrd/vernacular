import * as THREE from 'three'

import {
  frameSceneCamera,
  withDepthRangeOf,
  FLOOR_NODE_PREFIX,
  ROOF_KIND_ID,
  type Project,
  type ScopedSceneGraph,
} from '../../core'
import type { TextureAppearance } from '../loaders/image-texture-loader'
import type { SurfaceImages } from '../materials/surface-image'
import type { SceneRoot } from './scene-types'
import { pickSceneAt, type ScenePick, type ScenePickAt } from '../scene/pick-scene'
import { sceneBounds } from '../scene/scene-bounds'
import type { ElementBuilderRegistry } from './element-builder-registry'
import {
  createFramedSceneReconciler,
  NO_IMAGES,
  type FramedSceneReconciler,
} from './framed-scene-reconciler'
import type { FramedScene } from './framed-scene'
import type { FurnitureModelLookup } from './furniture-element-builder'
import {
  countSceneResources,
  type HeldResources,
  type SceneResourceCounts,
} from './scene-resource-counts'

export interface SceneViewInput {
  graph: ScopedSceneGraph
  paint?: Project['paint'] | undefined
  images?: SurfaceImages | undefined
  models?: FurnitureModelLookup | undefined
  ground?: TextureAppearance | undefined
  edgeOverlay: boolean
  showRoof: boolean
}

export type SceneExtent = Omit<FramedScene, 'root'>

export interface SceneView {
  readonly root: SceneRoot
  readonly extent: SceneExtent
  update(input: SceneViewInput): void
  pick(request: Omit<ScenePickAt, 'root'>): ScenePick
  /**
   * Call only after a frame of the view's current `root` was drawn: this frees the
   * objects that earlier scenes retired (ADR-0226).
   */
  frameDrawn(): void
  resourceCounts(): SceneResourceCounts
  dispose(): void
}

/** The reconciler of one edge overlay setting, which every build it caches baked in. */
interface OverlayReconciler {
  edgeOverlay: boolean
  reconciler: FramedSceneReconciler
}

/** The scene the latest update returned, and its extent, which reports everything but the root. */
interface ShownScene {
  framed: FramedScene
  extent: SceneExtent
}

function extentOf(framed: FramedScene): SceneExtent {
  const extent: SceneExtent & { root?: FramedScene['root'] } = { ...framed }
  delete extent.root
  return extent
}

/**
 * What a view holds between calls. A reconciler an edge overlay flip replaced is stale: its builds
 * may still be on screen until the next frame is drawn, so it is disposed then and not before
 * (ADR-0226).
 */
interface SceneViewState {
  builders: ElementBuilderRegistry
  current: OverlayReconciler | undefined
  stale: FramedSceneReconciler[]
  shown: ShownScene | undefined
  /** Each roof group the view took off a floor group of the shown scene while the roof is hidden,
   *  to that floor group. The group stays in its floor build, so it is neither rebuilt nor freed
   *  by hiding. */
  detachedRoofs: Map<THREE.Object3D, THREE.Object3D>
}

/** The reconciler for the edge overlay setting, a new one when the setting flipped. */
function reconcilerFor(state: SceneViewState, edgeOverlay: boolean): FramedSceneReconciler {
  if (state.current?.edgeOverlay !== edgeOverlay) {
    if (state.current !== undefined) state.stale.push(state.current.reconciler)
    state.current = {
      edgeOverlay,
      reconciler: createFramedSceneReconciler({ edgeOverlay }, state.builders),
    }
  }
  return state.current.reconciler
}

/** Puts each detached roof group back on its floor group, unless a rebuilt floor took it since. */
function restoreRoofs(detached: Map<THREE.Object3D, THREE.Object3D>): void {
  for (const [roof, floorGroup] of detached) {
    if (roof.parent === null) floorGroup.add(roof)
  }
  detached.clear()
}

/** Takes each roof group off its floor group in `root`, remembering the floor group. */
function detachRoofs(
  root: SceneRoot,
  roofs: readonly THREE.Object3D[],
  detached: Map<THREE.Object3D, THREE.Object3D>,
): void {
  for (const roof of roofs) {
    const floorGroup = roof.parent
    if (floorGroup?.parent !== root) continue
    floorGroup.remove(roof)
    detached.set(roof, floorGroup)
  }
}

/** The extent of the one-floor view once its hidden roofs are off it: the camera frames the
 *  framed floor's group, or everything drawn when that group is absent or empty, and the building
 *  top leaves the roofs out. */
function extentWithoutRoofs(
  framed: FramedScene,
  reconciler: FramedSceneReconciler,
  framedFloorId: string,
): SceneExtent {
  const bounds = sceneBounds(framed.root)
  const framedFloorName = `${FLOOR_NODE_PREFIX}${framedFloorId}`
  const framedFloor = framed.root.children.find(
    (child): child is SceneRoot => child instanceof THREE.Group && child.name === framedFloorName,
  )
  const framingBounds = (framedFloor && sceneBounds(framedFloor)) ?? bounds
  const pose = withDepthRangeOf(frameSceneCamera(framingBounds), bounds)
  const floorNodeIds = framed.root.children.map((child) => child.name)
  const buildingTopWorld = reconciler.buildingTopWithout(ROOF_KIND_ID, floorNodeIds)
  return { ...extentOf(framed), bounds, framingBounds, pose, buildingTopWorld }
}

function updateScene(state: SceneViewState, input: SceneViewInput): void {
  const reconciler = reconcilerFor(state, input.edgeOverlay)
  reconciler.setGroundAppearance(input.ground)
  reconciler.setSurfaceImages(input.images ?? NO_IMAGES)
  const framed = reconciler.reconcile(input.graph, input.paint, input.models)
  restoreRoofs(state.detachedRoofs)
  if (!input.showRoof) {
    detachRoofs(framed.root, reconciler.kindGroups(ROOF_KIND_ID), state.detachedRoofs)
  }
  const { framedFloorId } = input.graph
  const extent =
    state.detachedRoofs.size > 0 && framedFloorId != null
      ? extentWithoutRoofs(framed, reconciler, framedFloorId)
      : extentOf(framed)
  state.shown = { framed, extent }
}

function disposeStale(state: SceneViewState): void {
  for (const reconciler of state.stale) reconciler.dispose()
  state.stale = []
}

/** Frees what the drawn frame no longer shows: the stale reconcilers and the retired objects. */
function releaseReplaced(state: SceneViewState): void {
  disposeStale(state)
  if (state.shown !== undefined) state.current?.reconciler.releaseRetired()
}

/** Frees everything the view holds and drops its reconciler, so a later update builds from
 *  nothing. */
function disposeScene(state: SceneViewState): void {
  disposeStale(state)
  state.current?.reconciler.dispose()
  state.current = undefined
  state.shown = undefined
  state.detachedRoofs.clear()
}

/** Everything the view built and has not freed, in the current and the stale reconcilers. */
function heldResources(state: SceneViewState): HeldResources {
  const reconcilers = [...state.stale]
  if (state.current !== undefined) reconcilers.push(state.current.reconciler)
  const held = reconcilers.map((reconciler) => reconciler.heldResources())
  return {
    objects: held.flatMap((resources) => resources.objects),
    materials: held.flatMap((resources) => resources.materials),
  }
}

/** The scene the latest update returned, which a view that was never updated or was disposed
 *  does not have. */
function shownScene(state: SceneViewState): ShownScene {
  if (state.shown === undefined) {
    throw new Error('The scene view shows no scene until an update, and none after dispose')
  }
  return state.shown
}

/**
 * One view of the 3D scene: each update reconciles the graph through the registered builders,
 * reusing what still stands. A flip of the edge overlay starts a new reconciler, so every node is
 * built again with the new setting. What an update replaced is freed once frameDrawn reports that
 * a frame showing the new scene was drawn.
 */
export function createSceneView(options: { builders: ElementBuilderRegistry }): SceneView {
  const state: SceneViewState = {
    builders: options.builders,
    current: undefined,
    stale: [],
    shown: undefined,
    detachedRoofs: new Map(),
  }
  const shown = () => shownScene(state)
  return {
    get root() {
      return shown().framed.root
    },
    get extent() {
      return shown().extent
    },
    update: (input) => updateScene(state, input),
    pick(request) {
      return pickSceneAt({ ...request, root: shown().framed.root })
    },
    frameDrawn: () => releaseReplaced(state),
    resourceCounts: () => countSceneResources(heldResources(state)),
    dispose: () => disposeScene(state),
  }
}
