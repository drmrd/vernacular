import type { FinishRegion, SceneNode, ScopedSceneGraph, SurfaceTreatment } from '../../core'
import { disposeObject } from '../scene/dispose-object'
import { isGroundPlane } from '../scene/ground-plane'
import type { EdgeOverlayOptions } from '../scene/edge-overlay'
import type { SceneRoot } from './scene-types'
import type { SurfaceImages } from '../materials/surface-image'
import type { TextureAppearance } from '../loaders/image-texture-loader'
import type { ElementBuilderRegistry } from './element-builder-registry'
import type { KindBuild } from './element-builder'
import {
  buildFloorBuild,
  floorRequestOf,
  isCachedBuildFresh,
  sharesMaterialLineage,
  type CachedFloorBuild,
} from './floor-build'
import { dropEmptyScene, nextEmptyScene, type EmptyGraphScene } from './empty-graph-scene'
import type { FurnitureModelLookup } from './furniture-element-builder'
import {
  floorTopWorld,
  frameStackedScene,
  refreshGroundPlane,
  type FloorAssembly,
  type FramedScene,
} from './framed-scene'
import type { RetiredResources } from './retired-resources'
import type { HeldResources } from './scene-resource-counts'
import { sameRefs } from './same-refs'
import { detachCovers, restoreCovers, type DetachedCovers } from './roof-covers'

const BOX_ONLY: FurnitureModelLookup = { get: () => undefined }

type Paint = Record<string, SurfaceTreatment>

// The paint a reconcile uses when the caller passes none, shared so repeated paint-less
// reconciles see the same reference.
const NO_PAINT: Paint = {}

// The images a reconcile or a scene view update uses when none were set, shared so repeated calls
// see one reference and reuse their builds.
export const NO_IMAGES: SurfaceImages = {}

// Joins the floor node ids into the key a stacked scene is cached under, so a scene is
// reused only when the exact same floors, in the same order, are reconciled again.
const FLOOR_SET_SEPARATOR = '|'

// Splits the floor set from the framed floor in that key, so the same floors framed on a
// different floor are different scenes. No framed floor and a null one are the same key.
const FRAMED_FLOOR_SEPARATOR = '>'

// Ends the covers setting that leads that key, so a scene framed with the covers left out is a
// different scene from the one framed with them.
const COVERS_LEFT_OUT_SEPARATOR = '#'

export interface FramedSceneReconciler {
  reconcile(graph: ScopedSceneGraph, paint?: Paint, models?: FurnitureModelLookup): FramedScene
  /**
   * Frees what earlier reconciles replaced. Call it only once the scene the latest reconcile
   * returned is the one drawn: an older scene can still be on screen, and later reconciles may
   * have retired parts of it.
   */
  releaseRetired(): void
  /**
   * Frees everything the reconciler still holds: every cached floor build and its provider, the
   * ground planes of cached scenes, the current empty-graph scene, and the retired queue. Each
   * resource is freed once, resources a long-lived owner holds (a model template) are left alone,
   * and a second call frees nothing more. The caches are emptied, so a later reconcile rebuilds
   * every floor from scratch.
   */
  dispose(): void
  /**
   * Everything the reconciler holds and has not freed. The objects are the kind groups of each
   * cached floor build, the root of each cached scene, the empty-graph scene, the retired queue,
   * and each hidden cover; one object can sit inside another, so a walk over them must count
   * each resource once.
   * The materials are those of each cached floor build's provider and each retired provider.
   */
  heldResources(): HeldResources
  /**
   * Sets whether later reconciles show the ROOF_COVER objects. A hidden cover is taken off its
   * parent and put back before the next reconcile, so the builds reuse or retire it as if it had
   * never left, and hiding neither rebuilds nor frees it. In the one-floor view a hidden cover
   * counts toward neither the camera framing nor the building top; in the whole-building view it
   * still counts, so the toggle does not move the camera there.
   */
  setCoversShown(coversShown: boolean): void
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
  /**
   * Sets the finish regions that later reconciles draw with. The references of the regions count,
   * not their contents: a floor with a new one runs its builders again with the same provider, so a
   * builder whose nodes draw the same keeps its objects.
   */
  setFinishRegions(regions: readonly FinishRegion[] | undefined): void
}

/** A floor build's kind groups in registry order. */
function buildGroups(build: CachedFloorBuild): SceneRoot[] {
  return [...build.kinds.values()].map((kind) => kind.group)
}

/**
 * Retires what a replaced floor build's successor dropped from it. A successor that draws from a
 * different provider reused nothing, which is the end of the floor's build lineage (a paint,
 * images, or elevation change), so every kind group of the replaced build retires with its
 * provider.
 */
function retireReplacedBuild(
  replaced: CachedFloorBuild,
  successor: CachedFloorBuild,
  retired: RetiredResources,
): void {
  if (replaced.materials === successor.materials) {
    for (const object of successor.retired) retired.objects.add(object)
    return
  }
  for (const group of buildGroups(replaced)) retired.objects.add(group)
  retired.providers.add(replaced.materials)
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

function heldResourcesOf(state: ReconcilerState): HeldResources {
  const builds = [...state.cache.values()]
  const scenes = [...state.scenes.values()].map((scene) => scene.framed.root)
  const empty = state.emptyScene === undefined ? [] : [state.emptyScene.framed.root]
  const objects = [
    ...builds.flatMap(buildGroups),
    ...scenes,
    ...empty,
    ...state.retired.objects,
    ...state.detachedCovers.keys(),
  ]
  const providers = [...builds.map((build) => build.materials), ...state.retired.providers]
  return {
    objects,
    materials: providers.flatMap((provider) => provider.heldMaterials()),
    textures: providers.flatMap((provider) => provider.heldTextures()),
  }
}

/** Frees every retired object and provider, then empties the queue. */
function freeRetired(retired: RetiredResources): void {
  for (const object of retired.objects) disposeObject(object)
  for (const provider of retired.providers) provider.dispose()
  retired.objects.clear()
  retired.providers.clear()
}

/** A kind build's top, or its cover-free top while the covers are left out. */
function kindTopOf(kind: KindBuild, coversLeftOut: boolean): number {
  return coversLeftOut ? (kind.uncoveredTop ?? kind.top) : kind.top
}

/** A floor build's own reach toward the building top, in world millimeters: the larger of its
 *  wall or ceiling top (floorTopWorld) and its tallest kind build (ridges, chimney tops). */
function floorBuildTopWorld(build: CachedFloorBuild, coversLeftOut: boolean): number {
  const { elevation } = build.floorNode
  return Math.max(
    floorTopWorld(elevation, build.entities.rooms),
    ...[...build.kinds.values()].map((kind) => elevation + kindTopOf(kind, coversLeftOut)),
  )
}

/** Maps a cached floor build to the assembly input frameStackedScene stacks it from: its
 *  node, its kind groups in registry order, the entities its fade targets enroll from, the room
 *  outlines it contributes, and its reach toward the building top (floorBuildTopWorld). */
function floorAssembly(build: CachedFloorBuild, coversLeftOut: boolean): FloorAssembly {
  return {
    node: build.floorNode,
    subgroups: [...build.kinds.values()].map((kind) => kind.group),
    entities: build.entities,
    roomPolygons: build.roomPolygons,
    topWorld: floorBuildTopWorld(build, coversLeftOut),
  }
}

/** The per-reconcile inputs each floor's build is derived from, bundled to stay within
 *  the argument limit. */
interface ReconcilePass {
  graph: ScopedSceneGraph
  paint: Paint
  images: SurfaceImages
  finishRegions: readonly FinishRegion[] | undefined
  models: FurnitureModelLookup
  view: EdgeOverlayOptions
  builders: ElementBuilderRegistry
  cache: Map<string, CachedFloorBuild>
  retired: RetiredResources
  appearance: TextureAppearance | undefined
  coversShown: boolean
  detachedCovers: DetachedCovers
}

/**
 * Returns the cached build for a floor when its node, paint, images, finish regions, furniture
 * readiness, and element nodes are all unchanged, else builds it afresh (reusing the unchanged
 * sub-groups of the prior build when its paint, images, and elevation are unchanged) and stores it
 * under the floor id.
 */
function reuseOrBuildFloor(node: SceneNode, pass: ReconcilePass): CachedFloorBuild {
  const { graph, models, view, builders, cache, retired } = pass
  const cached = cache.get(node.id)
  const request = floorRequestOf(node, pass, cached)
  if (cached !== undefined && isCachedBuildFresh(cached, request)) return cached
  // After a paint, image, or elevation change prev is undefined and the floor rebuilds whole;
  // otherwise each builder reuses what still stands of its prior build.
  const prev = cached !== undefined && sharesMaterialLineage(cached, request) ? cached : undefined
  const build = buildFloorBuild({ ...request, graph, builders, view, prev, models })
  if (cached !== undefined) retireReplacedBuild(cached, build, retired)
  cache.set(node.id, build)
  return build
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

/** Whether the pass leaves its hidden covers out of the framing and the building top, which
 *  only the one-floor view does. */
function coversLeftOutOf(pass: ReconcilePass): boolean {
  return !pass.coversShown && pass.graph.framedFloorId != null
}

/** The key a stacked scene is cached under: whether its covers are left out, its floor set, and
 *  its framed floor. */
function sceneKeyOf(graph: ScopedSceneGraph, coversLeftOut: boolean): string {
  const floorSetKey = graph.nodes.map((node) => node.id).join(FLOOR_SET_SEPARATOR)
  const framedFloorKey = `${FRAMED_FLOOR_SEPARATOR}${graph.framedFloorId ?? ''}`
  return `${String(coversLeftOut)}${COVERS_LEFT_OUT_SEPARATOR}${floorSetKey}${framedFloorKey}`
}

/**
 * Stacks the pass's floors into a scene, returning the cached scene for the floor set, framed
 * floor, and covers setting when it holds the exact same builds. Any cached scene this pass drops
 * retires its ground plane: one whose floor builds were replaced, one that shares a build with
 * the new scene, or one the new scene replaces under an ambiguous floor-set key (a floor id
 * containing the separator).
 */
function reconcileStackedScene(
  pass: ReconcilePass,
  scenes: Map<string, AssembledScene>,
): FramedScene {
  const { graph, cache, retired, appearance } = pass
  const coversLeftOut = coversLeftOutOf(pass)
  const builds = graph.nodes.map((node) => reuseOrBuildFloor(node, pass))
  evictScenesOfReplacedBuilds(scenes, cache, retired)
  const key = sceneKeyOf(graph, coversLeftOut)
  const cached = scenes.get(key)
  if (cached !== undefined && sameRefs(cached.builds, builds)) {
    refreshGroundPlane(cached.framed.root, { gradeElevation: graph.gradeElevation, appearance })
    return cached.framed
  }
  const floors = builds.map((build) => floorAssembly(build, coversLeftOut))
  if (coversLeftOut) {
    for (const group of floors.flatMap((floor) => floor.subgroups)) {
      detachCovers(group, pass.detachedCovers)
    }
  }
  const framed = frameStackedScene(
    floors,
    { gradeElevation: graph.gradeElevation, appearance },
    graph.framedFloorId,
  )
  evictScenesSharingBuilds(scenes, { key, builds }, retired)
  if (cached !== undefined) retireGroundPlanes(cached.framed, retired)
  scenes.set(key, { framed, builds })
  return framed
}

/** What a reconciler holds from one reconcile to the next. */
interface ReconcilerState {
  view: EdgeOverlayOptions
  builders: ElementBuilderRegistry
  cache: Map<string, CachedFloorBuild>
  scenes: Map<string, AssembledScene>
  retired: RetiredResources
  emptyScene: EmptyGraphScene | undefined
  appearance: TextureAppearance | undefined
  images: SurfaceImages
  finishRegions: readonly FinishRegion[] | undefined
  coversShown: boolean
  /** Each cover taken off its parent while the covers are hidden, to that parent. */
  detachedCovers: DetachedCovers
}

/** What one reconcile is asked to draw: the graph, its paint, and its furniture models. */
interface ReconcileRequest {
  graph: ScopedSceneGraph
  paint: Paint
  models: FurnitureModelLookup
}

function reconcileGraph(state: ReconcilerState, request: ReconcileRequest): FramedScene {
  const { graph, paint } = request
  const { images, appearance, retired } = state
  restoreCovers(state.detachedCovers)
  if (graph.nodes.length === 0) {
    const inputs = { graph, paint, images }
    state.emptyScene = nextEmptyScene({ current: state.emptyScene, inputs, appearance, retired })
    return state.emptyScene.framed
  }
  state.emptyScene = dropEmptyScene(state.emptyScene, retired)
  const framed = reconcileStackedScene({ ...state, ...request }, state.scenes)
  if (!state.coversShown) detachCovers(framed.root, state.detachedCovers)
  return framed
}

/** Frees everything the reconciler holds, each hidden cover with its restored parent. */
function disposeHeld(state: ReconcilerState): void {
  restoreCovers(state.detachedCovers)
  discardCaches(state.cache, state.scenes, state.retired)
  state.emptyScene = dropEmptyScene(state.emptyScene, state.retired)
  freeRetired(state.retired)
}

/**
 * Builds the preview scene by stacking every floor of the graph through the registered
 * element builders, caching each floor's build per floor id so an unchanged floor is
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
 * What a reconcile replaces (a rebuilt sub-group, a floor build and provider a paint, images, or
 * elevation change replaced, a dropped scene's ground plane, a superseded empty-graph scene) is retired, not
 * freed, until the caller runs releaseRetired once the scene the latest reconcile returned is
 * the one drawn. dispose frees everything still held, for the owner that drops the reconciler.
 */
export function createFramedSceneReconciler(
  view: EdgeOverlayOptions,
  builders: ElementBuilderRegistry,
): FramedSceneReconciler {
  const state: ReconcilerState = {
    view,
    builders,
    cache: new Map(),
    scenes: new Map(),
    retired: { objects: new Set(), providers: new Set() },
    emptyScene: undefined,
    appearance: undefined,
    images: NO_IMAGES,
    finishRegions: undefined,
    coversShown: true,
    detachedCovers: new Map(),
  }
  return {
    reconcile(graph, paint = NO_PAINT, models = BOX_ONLY) {
      return reconcileGraph(state, { graph, paint, models })
    },
    releaseRetired() {
      freeRetired(state.retired)
    },
    dispose: () => disposeHeld(state),
    heldResources: () => heldResourcesOf(state),
    setCoversShown(coversShown) {
      state.coversShown = coversShown
    },
    setGroundAppearance(next) {
      state.appearance = next
    },
    setSurfaceImages(next) {
      state.images = next
    },
    setFinishRegions(next) {
      state.finishRegions = next
    },
  }
}
