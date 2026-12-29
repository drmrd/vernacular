import type * as THREE from 'three'

import {
  WALL_NODE_PREFIX,
  floorIdOf,
  sceneGraphOf,
  type ElementSceneNode,
  type FinishRegion,
  type FurnitureSceneNode,
  type OpeningSceneNode,
  type Point,
  type RoomSceneNode,
  type SceneGraph,
  type SceneNode,
  surfaceKeyOwnerId,
  type SurfaceTreatment,
  type WallSceneNode,
} from '../../core'
import { sameSurfaceImages } from '../materials/surface-image'
import { PhysicalMaterialProvider } from '../materials/physical-material-provider'
import { applyEdgeOverlay, type EdgeOverlayOptions } from '../scene/edge-overlay'
import type { NearWallEnrollmentEntities } from '../scene/near-wall-transparency-enrollment'
import { markShadowCasters } from '../scene/shadow-casters'
import type { SurfaceImages } from '../materials/surface-image'
import {
  SKIP_EDGE_OVERLAY,
  type ElementBuilder,
  type FloorBuildContext,
  type KindBuild,
} from './element-builder'
import type { ElementBuilderRegistry } from './element-builder-registry'
import { furnitureBuildKind, type FurnitureModelLookup } from './furniture-element-builder'
import { sameRefs } from './same-refs'

/**
 * The identity a cached floor build is keyed on: the active floor node, the paint set, the
 * ready images on the floor's own surfaces (floorImagesOf), its finish regions, the furniture
 * readiness signature, and the floor's element nodes. A later reconcile that matches all six reuses
 * the cached build untouched (isCachedBuildFresh); any difference rebuilds. The site grade is
 * deliberately not part of the key: the ground plane is per-scene, refreshed on the assembled root
 * after the cache lookup, so a grade-only edit stays a cache hit.
 */
export interface FloorRequest {
  floorNode: SceneNode
  paint: Record<string, SurfaceTreatment>
  images: SurfaceImages
  /** The finish regions of the floor's rooms and of its outside (floorFinishRegionsOf). */
  finishRegions?: readonly FinishRegion[] | undefined
  readySignature: string
  /**
   * The floor's nodes of every registered kind, in registry order (floorElementsOf). A kind
   * such as a chimney segment can change while its floor node stays the same, so a cached build
   * is reused only while these stay the same node objects.
   */
  elements: readonly ElementSceneNode[]
}

/**
 * One floor's build: the build of each registered kind with a node on the floor, in registry
 * order, so a later edit can hand each builder its previous build to reuse from. The floor's
 * wall, room, opening, and furniture nodes ride along for the near-wall fade enrollment, and its
 * room outlines so the assembled scene can union them across floors. A build carries no
 * assembled root of its own: reconcile stacks the kind groups into the scene root, so an
 * unchanged floor's build seats into whichever scene reuses it.
 */
export interface CachedFloorBuild extends FloorRequest {
  kinds: ReadonlyMap<string, KindBuild>
  /** The objects this build dropped from the build it reused from. */
  retired: readonly THREE.Object3D[]
  entities: NearWallEnrollmentEntities
  roomPolygons: readonly (readonly Point[])[]
  // The provider every kind build of this build draws from. A build that reuses a prior one's
  // objects keeps the prior provider, so one provider serves a floor's whole build lineage
  // and retires only with the last build that uses it.
  materials: PhysicalMaterialProvider
}

/**
 * Reads the nodes of one kind on one floor from the graph's elements. The elements are taken
 * through sceneGraphOf, so a graph whose named arrays were replaced without its elements still
 * builds what its named arrays hold.
 */
export function floorNodesOf(graph: SceneGraph, floorNode: SceneNode) {
  const floorId = floorIdOf(floorNode)
  const { elements } = sceneGraphOf(graph)
  return <Node extends ElementSceneNode>(kindId: string): Node[] =>
    ((elements[kindId] ?? []) as readonly Node[]).filter((node) => node.floorId === floorId)
}

/** The floor's nodes of every registered kind, in registry order. */
export function floorElementsOf(
  graph: SceneGraph,
  floorNode: SceneNode,
  builders: ElementBuilderRegistry,
): ElementSceneNode[] {
  const nodesOf = floorNodesOf(graph, floorNode)
  return builders.builders.flatMap((builder) => nodesOf(builder.kind))
}

/**
 * A stable string of the floor's furniture content hashes tagged with the appearance their model
 * status calls for (ready mesh, failed box, loading box, or plain box). When a model turns ready,
 * starts loading, or its load fails this signature changes, defeating the whole-floor early-return
 * so the piece can rebuild.
 */
export function furnitureReadySignature(
  furniture: FurnitureSceneNode[],
  models: FurnitureModelLookup,
): string {
  return furniture
    .map(
      (node) =>
        `${node.assetRef.contentHash}:${furnitureBuildKind(models.get(node.assetRef.contentHash))}`,
    )
    .sort()
    .join('|')
}

/**
 * Reconciles one kind, then gives each object the builder newly built the view's edge overlay
 * (unless it opts out, ADR-0132) and its shadow flags. A reused object was treated when it was
 * built, so it is not treated again.
 */
function reconcileKind(
  builder: ElementBuilder,
  context: FloorBuildContext,
  previous: KindBuild | undefined,
): KindBuild {
  const standing = new Set(previous?.group.children)
  const next = builder.reconcile(context.nodesOf(builder.kind), context, previous)
  for (const object of next.group.children) {
    if (standing.has(object)) continue
    if (object.userData[SKIP_EDGE_OVERLAY] !== true) applyEdgeOverlay(object, context)
    markShadowCasters(object)
  }
  return next
}

/** The inputs a single floor build is computed from, including the prior build to reuse. */
interface FloorBuildInput extends Omit<FloorRequest, 'elements'> {
  /** The floor's element nodes when the caller already read them; read here when omitted. */
  elements?: readonly ElementSceneNode[]
  graph: SceneGraph
  builders: ElementBuilderRegistry
  view: EdgeOverlayOptions
  prev: CachedFloorBuild | undefined
  models: FurnitureModelLookup
}

function floorBuildContext(input: FloorBuildInput, materials: PhysicalMaterialProvider) {
  const { floorNode, graph, paint, images, finishRegions, models, view } = input
  const context: FloorBuildContext = {
    floor: floorNode,
    materials,
    paint,
    images,
    finishRegions,
    models,
    edgeOverlay: view.edgeOverlay === true,
    planGeometry: graph.planGeometry?.find((plan) => plan.floorId === floorIdOf(floorNode)),
    nodesOf: floorNodesOf(graph, floorNode),
  }
  return context
}

/**
 * Builds a floor through each registered builder in order, handing it the kind's build in the
 * prior build to reuse from. A builder is skipped for a kind with no node on the floor and no
 * prior build; a kind whose nodes are all gone is reconciled to retire its objects, then left
 * out of the build. The build holds no assembled root or ground plane: reconcile stacks the kind
 * groups into the scene root and seats the shared ground plane per scene, after the cache lookup.
 */
export function buildFloorBuild(input: FloorBuildInput): CachedFloorBuild {
  const { floorNode, paint, images, finishRegions, prev, readySignature } = input
  const elements = input.elements ?? floorElementsOf(input.graph, floorNode, input.builders)
  const materials =
    prev?.materials ??
    new PhysicalMaterialProvider({ paint, images, floorElevation: floorNode.elevation })
  const context = floorBuildContext(input, materials)
  const kinds = new Map<string, KindBuild>()
  const retired: THREE.Object3D[] = []
  for (const builder of input.builders.builders) {
    const previous = prev?.kinds.get(builder.kind)
    const hasNodes = context.nodesOf(builder.kind).length > 0
    if (previous === undefined && !hasNodes) continue
    const next = reconcileKind(builder, context, previous)
    if (hasNodes) kinds.set(builder.kind, next)
    if (next !== previous) retired.push(...next.retired)
  }
  const nodesOf = floorNodesOf(input.graph, floorNode)
  const entities: NearWallEnrollmentEntities = {
    walls: nodesOf<WallSceneNode>('wall'),
    rooms: nodesOf<RoomSceneNode>('room'),
    openings: nodesOf<OpeningSceneNode>('opening'),
    furniture: nodesOf<FurnitureSceneNode>('furniture'),
  }
  const roomPolygons = entities.rooms.map((room) => room.polygon)
  return {
    floorNode,
    paint,
    images,
    finishRegions,
    readySignature,
    kinds,
    elements,
    retired,
    entities,
    roomPolygons,
    materials,
  }
}

/**
 * Whether a cached build drew from the request's paint and images at the request's elevation, so
 * its material provider and unchanged sub-groups stay valid. The provider anchors images and
 * patterns at the elevation it was made with.
 */
export function sharesMaterialLineage(cached: CachedFloorBuild, request: FloorRequest): boolean {
  return (
    cached.paint === request.paint &&
    cached.images === request.images &&
    cached.floorNode.elevation === request.floorNode.elevation
  )
}

function roomRecordIdsOf(elements: readonly ElementSceneNode[]) {
  return elements
    .filter((node) => node.kind === 'room')
    .map((node) => (node as RoomSceneNode).recordId)
}

/**
 * The finish regions of the floor's rooms and of its outside, kept as the cached build's own list
 * while they are the same, so a region that changes on another floor leaves this floor's build
 * fresh.
 */
function floorFinishRegionsOf(
  { finishRegions = [] }: Pick<FloorBuildInput, 'finishRegions'>,
  { floorNode, elements }: Pick<FloorRequest, 'floorNode' | 'elements'>,
  cached: CachedFloorBuild | undefined,
): readonly FinishRegion[] {
  const recordIds = roomRecordIdsOf(elements)
  const owned = finishRegions.filter(({ scope }) =>
    scope.kind === 'room'
      ? recordIds.includes(scope.roomRecordId)
      : scope.floorId === floorIdOf(floorNode),
  )
  const kept = cached?.finishRegions
  return kept !== undefined && sameRefs(kept, owned) ? kept : owned
}

/** What holds the surfaces of a floor: its nodes and its finish regions. */
interface FloorSurfaces extends Pick<FloorRequest, 'floorNode' | 'elements'> {
  finishRegions: readonly FinishRegion[]
}

/**
 * The ids whose surfaces a floor draws: the floor, its elements, its walls (the facet of a bay is
 * a wall whose element is the bay), the records of its rooms, and the finish regions of those rooms
 * and of its outside (see `surfaceKeyOwnerId`).
 */
function imageOwnersOf({ floorNode, elements, finishRegions }: FloorSurfaces) {
  return new Set([
    floorIdOf(floorNode),
    ...elements.map((node) => node.element.id),
    ...elements
      .filter((node) => node.kind === 'wall')
      .map((node) => node.id.slice(WALL_NODE_PREFIX.length)),
    ...roomRecordIdsOf(elements),
    ...finishRegions.map(({ id }) => id),
  ])
}

/**
 * The images on the surfaces the floor draws (imageOwnersOf), kept as the cached build's own
 * object while they draw the same, so a texture turning ready on another floor leaves this floor's
 * build fresh.
 */
function floorImagesOf(
  images: SurfaceImages,
  floor: FloorSurfaces,
  cached: CachedFloorBuild | undefined,
): SurfaceImages {
  const owners = imageOwnersOf(floor)
  const owned = Object.fromEntries(
    Object.entries(images).filter(([key]) => owners.has(surfaceKeyOwnerId(key))),
  )
  if (cached !== undefined && sameSurfaceImages(cached.images, owned)) {
    return cached.images
  }
  return owned
}

/** The request a floor's build is keyed on, its images and finish regions narrowed to the floor. */
export function floorRequestOf(
  floorNode: SceneNode,
  inputs: Pick<
    FloorBuildInput,
    'graph' | 'paint' | 'images' | 'finishRegions' | 'models' | 'builders'
  >,
  cached: CachedFloorBuild | undefined,
): FloorRequest {
  const furniture = floorNodesOf(inputs.graph, floorNode)<FurnitureSceneNode>('furniture')
  const elements = floorElementsOf(inputs.graph, floorNode, inputs.builders)
  const finishRegions = floorFinishRegionsOf(inputs, { floorNode, elements }, cached)
  return {
    floorNode,
    paint: inputs.paint,
    images: floorImagesOf(inputs.images, { floorNode, elements, finishRegions }, cached),
    finishRegions,
    readySignature: furnitureReadySignature(furniture, inputs.models),
    elements,
  }
}

/** Whether a cached build still matches the request in every keyed field, so it can be reused. */
export function isCachedBuildFresh(cached: CachedFloorBuild, request: FloorRequest): boolean {
  return (
    cached.floorNode === request.floorNode &&
    sharesMaterialLineage(cached, request) &&
    cached.finishRegions === request.finishRegions &&
    cached.readySignature === request.readySignature &&
    sameRefs(cached.elements, request.elements)
  )
}
