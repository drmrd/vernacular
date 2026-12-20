import type { ChangeSet } from '../commands/change-set'
import { BUILTIN_ELEMENT_KINDS } from '../elements/builtin-kinds'
import type { ElementKindRegistry, RoomCutShape } from '../elements/element-kind'
import { cachedPerFloor, createFloorRevisions } from './floor-revisions'
import type { FloorRevisions, FloorStamp } from './floor-revisions'
import { openingsWithHosts } from './opening-hosts'
import { createPlacedBodiesDeriver } from './overlapping-roof-bodies'
import { openingRoomSide } from './opening-room-side'
import { cutRoomNode } from './room-cut'
import {
  PURE_NODE_DERIVATIONS,
  deriveDimensionNode,
  deriveFloorNode,
  deriveFurnitureNode,
  projectOpeningNode,
  deriveStairNode,
  deriveUnderlayNode,
  deriveWallNode,
  roomNodesFromPlanGeometry,
} from './scene-graph'
import { assembleSceneGraph, createKindNodeDerivers } from './scene-graph-assembly'
import type { SceneNodeDerivations } from './scene-graph-assembly'
import type { Floor, Opening, Project, Stair, Wall } from '../model/types'
import { getOrCreate } from '../topology/get-or-create'
import { createPlanGeometryDeriver, type FloorPlanGeometry } from '../topology/floor-plan-geometry'
import type {
  OpeningSceneNode,
  RoomSceneNode,
  SceneGraph,
  SceneNode,
  StairSceneNode,
} from './scene-graph'

/**
 * Cached uncut room nodes plus the inputs they were built from. The room cache is
 * keyed on `floor.walls`, not the floor, so an edit that yields a new `Floor`
 * but keeps the same walls array (such as an opening edit) reuses the rooms.
 * Two inputs are not captured by the walls key: the plan geometry's `rooms`
 * reference (a new records list binds new ids over the same walls), and the floor
 * itself, whose id and ceiling height each room node copies.
 */
interface CachedRoomNodes {
  stamp: FloorStamp
  rooms: FloorPlanGeometry['rooms']
  nodes: RoomSceneNode[]
}

/**
 * The opening node plus the inputs it was derived against: the floor that held it, the host-wall
 * reference, and the room nodes.
 */
interface CachedOpeningNode {
  stamp: FloorStamp
  hostWall: Wall
  rooms: readonly RoomSceneNode[]
  node: OpeningSceneNode
}

/**
 * Whether the cached node's room side still holds. The same room-node array means nothing moved;
 * otherwise the side is read again, and the new array is remembered when the side is unchanged.
 */
function roomSideHolds(cached: CachedOpeningNode, rooms: readonly RoomSceneNode[]): boolean {
  if (cached.rooms === rooms) {
    return true
  }
  const holds = openingRoomSide(cached.node, rooms) === cached.node.roomSide
  if (holds) {
    cached.rooms = rooms
  }
  return holds
}

/**
 * Derives a floor's opening nodes. Reuses a cached node only while the Opening and its host Wall
 * references, the owning stretch's thickness, the floor and its revision, and the opening's room
 * side are unchanged. The floor's
 * room-node array is the same reference as when the node was cached, or
 * openingRoomSide(cachedNode, rooms) still equals cachedNode.roomSide (then the new array is
 * remembered). Otherwise it derives a new node, so a view that reuses a 3D group by node reference
 * rebuilds a window exactly when its side changes. A replaced host wall changes the opening
 * geometry without changing the opening reference, so the cache compares the host wall too.
 */
function cachedOpeningNodes(revisions: FloorRevisions): SceneNodeDerivations['openingNodes'] {
  const cache = new WeakMap<Opening, CachedOpeningNode>()
  return (floor, rooms, geometry) =>
    openingsWithHosts(floor, geometry).map((hosted) => {
      const { opening, hostWall, thickness } = hosted
      const cached = cache.get(opening)
      if (
        cached !== undefined &&
        revisions.isCurrent(cached.stamp, floor) &&
        cached.hostWall === hostWall &&
        cached.node.hostThickness === thickness &&
        roomSideHolds(cached, rooms)
      ) {
        return cached.node
      }
      const node = projectOpeningNode(floor, hosted, rooms)
      cache.set(opening, { stamp: revisions.stamp(floor), hostWall, rooms, node })
      return node
    })
}

/**
 * Derives a floor's room nodes before any element cuts them, reusing the cached
 * nodes while the floor's walls array, the plan geometry's `rooms` reference, and
 * the floor and its revision are all unchanged. Keying on `floor.walls` lets an
 * edit that yields a new floor with the same walls (an opening edit) reuse the
 * rooms, while a record edit still rebuilds them.
 */
function cachedRoomNodes(
  revisions: FloorRevisions,
): (floor: Floor, geometry: FloorPlanGeometry) => RoomSceneNode[] {
  const cache = new WeakMap<readonly Wall[], CachedRoomNodes>()
  return (floor, geometry) => {
    const cached = cache.get(floor.walls)
    if (
      cached !== undefined &&
      cached.rooms === geometry.rooms &&
      revisions.isCurrent(cached.stamp, floor)
    ) {
      return cached.nodes
    }
    const nodes = roomNodesFromPlanGeometry(floor, geometry)
    cache.set(floor.walls, { stamp: revisions.stamp(floor), rooms: geometry.rooms, nodes })
    return nodes
  }
}

/** The room nodes after the cut, plus the key of the shapes that cut them. */
interface CachedCutRoomNodes {
  cutShapesKey: string
  nodes: RoomSceneNode[]
}

/**
 * Cuts a floor's room nodes, reusing the cut nodes while the uncut nodes, every footprint
 * corner, and every top are unchanged. The shapes come in new arrays on each derivation, so they are
 * compared by value. The uncut nodes carry the ceiling heights that the tops are measured against.
 */
function cutRoomNodesFor(
  cutRoomCache: WeakMap<readonly RoomSceneNode[], CachedCutRoomNodes>,
  uncutNodes: readonly RoomSceneNode[],
  cutShapes: readonly RoomCutShape[],
): RoomSceneNode[] {
  const cutShapesKey = JSON.stringify(cutShapes)
  const cached = cutRoomCache.get(uncutNodes)
  if (cached?.cutShapesKey === cutShapesKey) return cached.nodes
  const nodes = uncutNodes.map((room) => cutRoomNode(room, cutShapes))
  cutRoomCache.set(uncutNodes, { cutShapesKey, nodes })
  return nodes
}

export interface SceneGraphDeriver {
  derive(project: Project): SceneGraph
  /** Drops the cache entries that the change set names and the entries that depend on them. */
  invalidate(changes: ChangeSet): void
}

/**
 * Builds a stateful deriver that memoizes each element's scene node by the source object's
 * reference. This is the entity-keyed dirty tracking from
 * the design specification, sections 6.1 and 6.10: re-deriving reuses cached
 * nodes for entities whose reference is unchanged and rebuilds only replaced
 * ones. It pairs with the immutable-update handler convention, where an edited
 * floor or wall becomes a new object while untouched ones keep their reference.
 *
 * Every node on a floor depends on that floor's own fields, which the reference of an element does
 * not capture. Whoever changes a project hands the change set to `invalidate` before the next
 * `derive`, and the nodes of each floor it names as changed are derived again. An entry compares
 * only what is neither its key nor a field of its floor: the room entry the plan geometry's rooms,
 * and the opening entry its host wall, the owning wall's thickness, and the room side.
 *
 * Each registered element kind's node deriver is made once here, so a kind that caches its
 * nodes, such as the chimney kind, keeps its cache from one project to the next.
 * The WeakMaps are keyed by the source object so dropped entities do not leak.
 */
export function createSceneGraphDeriver(
  kinds: ElementKindRegistry = BUILTIN_ELEMENT_KINDS,
): SceneGraphDeriver {
  const revisions = createFloorRevisions()
  const floorCache = new WeakMap<Floor, SceneNode>()
  const cutRoomCache = new WeakMap<readonly RoomSceneNode[], CachedCutRoomNodes>()
  const stairsCache = new WeakMap<readonly Stair[], StairSceneNode[]>()
  const stairCache = new WeakMap<Stair, StairSceneNode>()
  const kindDerivers = createKindNodeDerivers(kinds, revisions.of)
  const planGeometryOfFloor = createPlanGeometryDeriver()
  const placedBodiesOfFloors = createPlacedBodiesDeriver()
  const uncutRoomNodes = cachedRoomNodes(revisions)
  const underlayNode = cachedPerFloor(revisions, deriveUnderlayNode)
  const dimensionNode = cachedPerFloor(revisions, deriveDimensionNode)
  const stairNode = (stair: Stair) => getOrCreate(stairCache, stair, () => deriveStairNode(stair))

  const derivations: SceneNodeDerivations = {
    ...PURE_NODE_DERIVATIONS,
    floorNode: (floor) => getOrCreate(floorCache, floor, () => deriveFloorNode(floor)),
    wallNode: cachedPerFloor(revisions, deriveWallNode),
    planGeometry: (floor, records) => planGeometryOfFloor(floor, records),
    roomNodes: (floor, geometry, cutShapes) =>
      cutRoomNodesFor(cutRoomCache, uncutRoomNodes(floor, geometry), cutShapes),
    openingNodes: cachedOpeningNodes(revisions),
    underlayNodes: (floor) => floor.underlays.map((underlay) => underlayNode(floor, underlay)),
    dimensionNodes: (floor) => floor.dimensions.map((item) => dimensionNode(floor, item)),
    stairNodes: ({ stairs }) => getOrCreate(stairsCache, stairs, () => stairs.map(stairNode)),
    furnitureNode: cachedPerFloor(revisions, deriveFurnitureNode),
    placedBodies: (project) => placedBodiesOfFloors(project),
  }

  return {
    derive: (project) => assembleSceneGraph(project, derivations, kindDerivers),
    invalidate: ({ floors }) => revisions.raise(floors.changed),
  }
}
