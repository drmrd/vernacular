import {
  type SceneGraph,
  type SceneNode,
  type ScopedSceneGraph,
  type SurfaceTreatment,
} from '../../core'
import { disposeObject } from '../scene/dispose-object'
import { isGroundPlane } from '../scene/ground-plane'
import type { EdgeOverlayOptions } from '../scene/edge-overlay'
import type { PhysicalMaterialProvider } from '../materials/physical-material-provider'
import type { SceneRoot } from '../scene/build-scene'
import type { SurfaceImages } from '../materials/surface-image'
import type { TextureAppearance } from '../loaders/image-texture-loader'
import {
  buildFloorBuild,
  collectSubgroupGroups,
  floorEntities,
  furnitureReadySignature,
  isCachedBuildFresh,
  sharesMaterialLineage,
  type CachedFloorBuild,
  type FloorRequest,
} from './floor-build'
import type { FurnitureModelLookup } from './furniture-element-builder'
import {
  buildFramedScene,
  floorTopWorld,
  frameStackedScene,
  refreshGroundPlane,
  type FloorAssembly,
  type FramedScene,
  type FramedSceneOptions,
} from './framed-scene'
import { sameRefs } from './same-refs'

const BOX_ONLY: FurnitureModelLookup = { get: () => undefined }

type Paint = Record<string, SurfaceTreatment>

// The paint a reconcile uses when the caller passes none, shared so repeated paint-less
// reconciles see the same reference.
const NO_PAINT: Paint = {}

// The images a reconcile uses when none were set, shared so repeated reconciles see one reference.
const NO_IMAGES: SurfaceImages = {}

// Joins the floor node ids into the key a stacked scene is cached under, so a scene is
// reused only when the exact same floors, in the same order, are reconciled again.
const FLOOR_SET_SEPARATOR = '|'

// Splits the floor set from the framed floor in that key, so the same floors framed on a
// different floor are different scenes. No framed floor and a null one are the same key.
const FRAMED_FLOOR_SEPARATOR = '>'

export interface FramedSceneReconciler {
  reconcile(graph: ScopedSceneGraph, paint?: Paint, models?: FurnitureModelLookup): FramedScene
  /**
   * Frees what earlier reconciles replaced, but only when `displayed` is the scene the latest
   * reconcile returned. For any other scene it frees nothing and keeps the queue for a later call:
   * that older scene can still be drawn, and later reconciles may have retired parts of it.
   */
  releaseRetired(displayed: FramedScene): void
  /**
   * Frees everything the reconciler still holds: every cached floor build and its provider, the
   * ground planes of cached scenes, the current empty-graph scene, and the retired queue. Each
   * resource is freed once, resources a long-lived owner holds (a model template) are left alone,
   * and a second call frees nothing more. The caches are emptied, so a later reconcile rebuilds
   * every floor from scratch.
   */
  dispose(): void
  /**
   * Sets the appearance that later reconciles give the ground plane, or none for the flat ground.
   * It applies to a graph with floors and to an empty one. A cached scene's plane is swapped in
   * place when its appearance changed, and a rebuilt scene seats a plane with it.
   */
  setGroundAppearance(appearance: TextureAppearance | undefined): void
  /**
   * Sets the ready surface images that later reconciles draw with, like setGroundAppearance. The
   * reference counts, not the contents: a new reference rebuilds each floor reconciled from then
   * on, whole and with a new provider, and the old provider retires until releaseRetired.
   */
  setSurfaceImages(images: SurfaceImages): void
}

type RetiredObject = Parameters<typeof disposeObject>[0]

/**
 * What reconciles replaced and nothing draws any more: rebuilt sub-groups, ground planes of
 * dropped scenes, superseded empty-graph scenes, and providers whose build lineage ended. They
 * wait here rather than being freed at once, because a render must not free what the scene on
 * screen may still draw; releaseRetired frees them once the scene the latest reconcile returned
 * is the one drawn. Disposing the reconciler routes everything it holds through the queue too.
 * One free happens at once: a cache hit with a new grade swaps the cached scene's ground plane
 * in place (refreshGroundPlane), and the old plane is detached in the same call, so no root
 * can draw it after it is freed.
 */
interface RetiredResources {
  objects: Set<RetiredObject>
  providers: Set<PhysicalMaterialProvider>
}

/** A floor build's sub-groups in assembly order: the wall first, then rooms, openings, furniture. */
function buildGroups(build: CachedFloorBuild): SceneRoot[] {
  return [build.wall, ...collectSubgroupGroups(build.rooms, build.openings, build.furniture)]
}

/**
 * Retires every sub-group of a replaced floor build that its successor did not reuse, by
 * identity, so a reused group is never freed. The provider retires only when the successor
 * draws from a different one, which is the end of the floor's build lineage (a paint or images change).
 */
function retireReplacedBuild(
  replaced: CachedFloorBuild,
  successor: CachedFloorBuild,
  retired: RetiredResources,
): void {
  const kept = new Set(buildGroups(successor))
  for (const group of buildGroups(replaced)) {
    if (!kept.has(group)) retired.objects.add(group)
  }
  if (replaced.materials !== successor.materials) retired.providers.add(replaced.materials)
}

/**
 * Retires the ground plane of a dropped scene, and nothing else of it: its floor groups'
 * sub-groups belong to cached floor builds, which retire them when they are replaced.
 */
function retireGroundPlanes(framed: FramedScene, retired: RetiredResources): void {
  for (const plane of framed.root.children.filter(isGroundPlane)) retired.objects.add(plane)
}

/**
 * Retires everything the caches still hold: every cached build's sub-groups and provider, and
 * every cached scene's ground plane. The caller empties the caches afterwards.
 */
function retireEverything(
  builds: Map<string, CachedFloorBuild>,
  scenes: Map<string, AssembledScene>,
  retired: RetiredResources,
): void {
  for (const build of builds.values()) {
    for (const group of buildGroups(build)) retired.objects.add(group)
    retired.providers.add(build.materials)
  }
  for (const scene of scenes.values()) retireGroundPlanes(scene.framed, retired)
}

/** Retires everything the caches hold, then empties them. */
function discardCaches(
  builds: Map<string, CachedFloorBuild>,
  scenes: Map<string, AssembledScene>,
  retired: RetiredResources,
): void {
  retireEverything(builds, scenes, retired)
  builds.clear()
  scenes.clear()
}

/** Frees every retired object and provider, then empties the queue. */
function freeRetired(retired: RetiredResources): void {
  for (const object of retired.objects) disposeObject(object)
  for (const provider of retired.providers) provider.dispose()
  retired.objects.clear()
  retired.providers.clear()
}

/** Maps a cached floor build to the assembly input frameStackedScene stacks it from: its
 *  node, its ordered sub-group list (wall first, then rooms, openings, furniture), the
 *  entities its fade targets enroll from, the room outlines it contributes, and its own
 *  reach toward the building top (floorTopWorld). */
function floorAssembly(build: CachedFloorBuild): FloorAssembly {
  return {
    node: build.floorNode,
    subgroups: buildGroups(build),
    entities: build.entities,
    roomPolygons: build.roomPolygons,
    topWorld: floorTopWorld(build.floorNode.elevation, build.entities.rooms),
  }
}

/** The per-reconcile inputs each floor's build is derived from, bundled to stay within
 *  the argument limit. */
interface ReconcilePass {
  graph: ScopedSceneGraph
  paint: Paint
  images: SurfaceImages
  models: FurnitureModelLookup
  view: EdgeOverlayOptions
  cache: Map<string, CachedFloorBuild>
  retired: RetiredResources
  appearance: TextureAppearance | undefined
}

/**
 * Returns the cached build for a floor when its node, paint, images, and furniture readiness
 * are all unchanged, else builds it afresh (reusing the unchanged sub-groups of the prior
 * build when its paint and images references are unchanged) and stores it under the floor id.
 */
function reuseOrBuildFloor(node: SceneNode, pass: ReconcilePass): CachedFloorBuild {
  const { graph, paint, images, models, view, cache, retired } = pass
  const entities = floorEntities(graph, node)
  const request: FloorRequest = {
    floorNode: node,
    paint,
    images,
    readySignature: furnitureReadySignature(entities.furniture, models),
  }
  const cached = cache.get(node.id)
  if (cached !== undefined && isCachedBuildFresh(cached, request)) {
    return cached
  }
  // A paint or image change swaps a reference, so prev is undefined and the floor rebuilds
  // whole; otherwise the prior build's unchanged room sub-groups are reused.
  const prev = cached !== undefined && sharesMaterialLineage(cached, request) ? cached : undefined
  const build = buildFloorBuild({ ...request, entities, view, prev, models })
  if (cached !== undefined) retireReplacedBuild(cached, build, retired)
  cache.set(node.id, build)
  return build
}

/** What the scene of a graph with no floors is built from: the graph, paint, and images. */
interface EmptyGraphInputs {
  graph: SceneGraph
  paint: Paint
  images: SurfaceImages
}

/** The scene of a graph with no floors, kept with its inputs so a reconcile with the same
 *  references (a StrictMode double render) returns it untouched. */
interface EmptyGraphScene extends EmptyGraphInputs {
  framed: FramedScene
}

/** Whether the cached empty-graph scene was built from exactly this graph, paint, and images. */
function isSameEmptyGraph(scene: EmptyGraphScene, inputs: EmptyGraphInputs): boolean {
  return (
    scene.graph === inputs.graph && scene.paint === inputs.paint && scene.images === inputs.images
  )
}

/** Returns the cached empty-graph scene with its ground plane seated for the current appearance. */
function reuseEmptyScene(
  scene: EmptyGraphScene,
  appearance: TextureAppearance | undefined,
): FramedScene {
  const { gradeElevation } = scene.graph
  refreshGroundPlane(scene.framed.root, { gradeElevation, appearance })
  return scene.framed
}

function buildEmptyGraphScene(
  inputs: EmptyGraphInputs,
  options: FramedSceneOptions,
): EmptyGraphScene {
  const { graph, paint, images } = inputs
  return { framed: buildFramedScene(graph, paint, { ...options, images }), graph, paint, images }
}

/** Retires the held empty-graph scene, if any, and returns the empty slot that replaces it. */
function dropEmptyScene(scene: EmptyGraphScene | undefined, retired: RetiredResources): undefined {
  if (scene !== undefined) retired.objects.add(scene.framed.root)
  return undefined
}

/** What the empty-graph scene is chosen from: the one held now, the inputs, and how to draw it. */
interface EmptySceneChoice {
  current: EmptyGraphScene | undefined
  inputs: EmptyGraphInputs
  appearance: TextureAppearance | undefined
  view: EdgeOverlayOptions
  retired: RetiredResources
}

/**
 * A graph with no floors has no floor id to key a build by, so its scene is kept by graph,
 * paint, and images. Keeps the held empty-graph scene when its inputs match; else retires it
 * and builds a new one.
 */
function nextEmptyScene({
  current,
  inputs,
  appearance,
  view,
  retired,
}: EmptySceneChoice): EmptyGraphScene {
  if (current !== undefined) {
    if (isSameEmptyGraph(current, inputs)) {
      reuseEmptyScene(current, appearance)
      return current
    }
    dropEmptyScene(current, retired)
  }
  return buildEmptyGraphScene(inputs, { ...view, groundAppearance: appearance })
}

/** A framed scene together with the floor builds it stacked, so a later reconcile that
 *  reuses the exact same builds, in the same order, returns it untouched. */
interface AssembledScene {
  framed: FramedScene
  builds: CachedFloorBuild[]
}

/**
 * Drops every other cached scene that shares a floor build with the scene just assembled.
 * Assembling reparents a reused build's sub-groups into the new root, stranding them in any
 * earlier scene that also held that build (for instance the active-floor scene of a floor
 * that also appears in the whole-building scene). Evicting those scenes forces a rebuild on
 * their next reconcile rather than a cache hit returning a scene missing that floor.
 */
function evictScenesSharingBuilds(
  scenes: Map<string, AssembledScene>,
  kept: { key: string; builds: CachedFloorBuild[] },
  retired: RetiredResources,
): void {
  for (const [otherKey, scene] of scenes) {
    if (otherKey !== kept.key && scene.builds.some((build) => kept.builds.includes(build))) {
      scenes.delete(otherKey)
      retireGroundPlanes(scene.framed, retired)
    }
  }
}

/**
 * Drops every cached scene that stacked a floor build the cache has since replaced. Such a
 * scene can never be returned again, because a cache hit compares against the current builds,
 * so its ground plane retires now rather than waiting for its floor set to come back.
 */
function evictScenesOfReplacedBuilds(
  scenes: Map<string, AssembledScene>,
  cache: Map<string, CachedFloorBuild>,
  retired: RetiredResources,
): void {
  for (const [key, scene] of scenes) {
    if (scene.builds.some((build) => cache.get(build.floorNode.id) !== build)) {
      scenes.delete(key)
      retireGroundPlanes(scene.framed, retired)
    }
  }
}

/**
 * Stacks the pass's floors into a scene, returning the cached scene for the floor set and framed
 * floor when it holds the exact same builds. Any cached scene this pass drops retires its ground
 * plane: one whose floor builds were replaced, one that shares a build with the new scene, or one
 * the new scene replaces under an ambiguous floor-set key (a floor id containing the separator).
 */
function reconcileStackedScene(
  pass: ReconcilePass,
  scenes: Map<string, AssembledScene>,
): FramedScene {
  const { graph, cache, retired, appearance } = pass
  const builds = graph.nodes.map((node) => reuseOrBuildFloor(node, pass))
  evictScenesOfReplacedBuilds(scenes, cache, retired)
  const floorSetKey = graph.nodes.map((node) => node.id).join(FLOOR_SET_SEPARATOR)
  const key = `${floorSetKey}${FRAMED_FLOOR_SEPARATOR}${graph.framedFloorId ?? ''}`
  const cached = scenes.get(key)
  if (cached !== undefined && sameRefs(cached.builds, builds)) {
    refreshGroundPlane(cached.framed.root, { gradeElevation: graph.gradeElevation, appearance })
    return cached.framed
  }
  const framed = frameStackedScene(
    builds.map(floorAssembly),
    { gradeElevation: graph.gradeElevation, appearance },
    graph.framedFloorId,
  )
  evictScenesSharingBuilds(scenes, { key, builds }, retired)
  if (cached !== undefined) retireGroundPlanes(cached.framed, retired)
  scenes.set(key, { framed, builds })
  return framed
}

/**
 * Builds the preview scene by stacking every floor of the graph through the per-entity
 * sub-group builders, caching each floor's build per floor id so an unchanged floor is
 * reused across reconciles. A single-floor (active-floor) graph is the one-floor case;
 * a whole-building graph (issue #479, ADR-0127) stacks one floor group per node at its
 * elevation, frames the camera over the whole building, and seats a single ground plane
 * sized to the whole footprint. The assembled scene is cached per floor set and framed floor, so
 * an unchanged pair returns the same FramedScene with no rebuild and no camera reframe.
 *
 * The view options (the surface-edge overlay toggle, ADR-0132) are fixed for the
 * reconciler's lifetime, so every cached sub-group was built with the same setting; the
 * scene view constructs a fresh reconciler when the toggle flips, which discards the
 * stale builds rather than reusing groups that baked the other setting in.
 *
 * What a reconcile replaces (a rebuilt sub-group, a floor build and provider a paint or images
 * change replaced, a dropped scene's ground plane, a superseded empty-graph scene) is retired, not
 * freed, until the caller runs releaseRetired with the scene the latest reconcile returned,
 * once that scene is the one drawn. dispose frees everything still held, for the owner that
 * drops the reconciler.
 */
export function createFramedSceneReconciler(view: EdgeOverlayOptions = {}): FramedSceneReconciler {
  const buildsByFloorId = new Map<string, CachedFloorBuild>()
  const scenesByFloorSet = new Map<string, AssembledScene>()
  const retired: RetiredResources = { objects: new Set(), providers: new Set() }
  let emptyScene: EmptyGraphScene | undefined
  let latest: FramedScene | undefined
  let appearance: TextureAppearance | undefined
  let images = NO_IMAGES

  function reconcileGraph(graph: ScopedSceneGraph, paint: Paint, models: FurnitureModelLookup) {
    if (graph.nodes.length === 0) {
      const inputs = { graph, paint, images }
      emptyScene = nextEmptyScene({ current: emptyScene, inputs, appearance, view, retired })
      return emptyScene.framed
    }
    emptyScene = dropEmptyScene(emptyScene, retired)
    const pass = { graph, paint, images, models, view, cache: buildsByFloorId, retired, appearance }
    return reconcileStackedScene(pass, scenesByFloorSet)
  }

  return {
    reconcile(graph, paint = NO_PAINT, models = BOX_ONLY) {
      latest = reconcileGraph(graph, paint, models)
      return latest
    },
    releaseRetired(displayed) {
      if (displayed === latest) freeRetired(retired)
    },
    dispose() {
      discardCaches(buildsByFloorId, scenesByFloorSet, retired)
      emptyScene = dropEmptyScene(emptyScene, retired)
      latest = undefined
      freeRetired(retired)
    },
    setGroundAppearance(next) {
      appearance = next
    },
    setSurfaceImages(next) {
      images = next
    },
  }
}
