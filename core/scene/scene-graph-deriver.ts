import { BUILTIN_ELEMENT_KINDS } from '../elements/builtin-kinds'
import type { ElementKindRegistry, RoomCutShape } from '../elements/element-kind'
import { openingsWithHosts } from './opening-hosts'
import { createPlacedBodiesDeriver } from './overlapping-roof-bodies'
import { openingRoomSide } from './opening-room-side'
import { cutRoomNode } from './room-cut'
import {
  PURE_NODE_DERIVATIONS,
  deriveFloorNode,
  deriveFurnitureNode,
  projectOpeningNode,
  deriveStairNodes,
  deriveWallNode,
  roomNodesFromPlanGeometry,
} from './scene-graph'
import { assembleSceneGraph, createKindNodeDerivers } from './scene-graph-assembly'
import type { SceneNodeDerivations } from './scene-graph-assembly'
import type { Floor, FurnitureInstance, Opening, Project, Stair, Wall } from '../model/types'
import { getOrCreate } from '../topology/get-or-create'
import { createPlanGeometryDeriver, type FloorPlanGeometry } from '../topology/floor-plan-geometry'
import type {
  FurnitureSceneNode,
  OpeningSceneNode,
  RoomSceneNode,
  SceneGraph,
  SceneNode,
  StairSceneNode,
  WallSceneNode,
} from './scene-graph'

/**
 * Cached uncut room nodes plus the inputs they were built from. The room cache is
 * keyed on `floor.walls`, not the floor, so an edit that yields a new `Floor`
 * but keeps the same walls array (such as an opening edit) reuses the rooms.
 * Three inputs are not captured by the walls key and so are compared explicitly:
 * the plan geometry's `rooms` reference (a new records list binds new ids over
 * the same walls), `defaultCeilingHeight` (the ceiling-height
 * command spreads the floor and keeps the same walls array, so the ceiling
 * fallback must be compared to avoid serving stale heights), and the floor's
 * id (each room node copies it, and the same walls array can sit under a floor
 * with another id).
 */
interface CachedRoomNodes {
  floorId: string
  rooms: FloorPlanGeometry['rooms']
  defaultCeilingHeight: number
  nodes: RoomSceneNode[]
}

/**
 * The opening node plus the inputs it was derived against: the id of the floor that held it, the
 * host-wall reference, and the room nodes. The cache is keyed on the `Opening` alone, but the node
 * copies the floor's id, so that id is compared explicitly.
 */
interface CachedOpeningNode {
  floorId: string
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
 * references, the owning stretch's thickness, the floor's id, and the opening's room side are
 * unchanged. The floor's
 * room-node array is the same reference as when the node was cached, or
 * openingRoomSide(cachedNode, rooms) still equals cachedNode.roomSide (then the new array is
 * remembered). Otherwise it derives a new node, so a view that reuses a 3D group by node reference
 * rebuilds a window exactly when its side changes. A replaced host wall changes the opening
 * geometry without changing the opening reference, so the cache compares the host wall too, and the
 * node copies the floor's id, so that id is compared before the room side is read. Module-scope so
 * the deriver closure stays under its line cap, like `getOrCreate`.
 */
function openingNodesFor(
  openingCache: WeakMap<Opening, CachedOpeningNode>,
  { floor, geometry }: { floor: Floor; geometry: FloorPlanGeometry },
  rooms: readonly RoomSceneNode[],
): OpeningSceneNode[] {
  return openingsWithHosts(floor, geometry).map((hosted) => {
    const { opening, hostWall, thickness } = hosted
    const cached = openingCache.get(opening)
    if (
      cached !== undefined &&
      cached.floorId === floor.id &&
      cached.hostWall === hostWall &&
      cached.node.hostThickness === thickness &&
      roomSideHolds(cached, rooms)
    ) {
      return cached.node
    }
    const node = projectOpeningNode(floor, hosted, rooms)
    openingCache.set(opening, { floorId: floor.id, hostWall, rooms, node })
    return node
  })
}

/**
 * Derives a floor's room nodes before any element cuts them, reusing the cached
 * nodes while the floor's walls array, the plan geometry's `rooms` reference,
 * `defaultCeilingHeight`, and the floor's id are all unchanged. Keying on
 * `floor.walls` lets an edit that yields a new floor with the same walls (an
 * opening edit) reuse the rooms, while a record or ceiling height
 * edit still rebuilds them. A miss reads the rooms of the floor's plan
 * geometry. Module-scope so the deriver closure stays under its line cap, like
 * `openingNodesFor`.
 */
function roomNodesFor(
  roomCache: WeakMap<readonly Wall[], CachedRoomNodes>,
  { floor, geometry }: { floor: Floor; geometry: FloorPlanGeometry },
): RoomSceneNode[] {
  const cached = roomCache.get(floor.walls)
  if (
    cached !== undefined &&
    cached.rooms === geometry.rooms &&
    cached.defaultCeilingHeight === floor.defaultCeilingHeight &&
    cached.floorId === floor.id
  ) {
    return cached.nodes
  }
  const nodes = roomNodesFromPlanGeometry(floor, geometry)
  roomCache.set(floor.walls, {
    floorId: floor.id,
    rooms: geometry.rooms,
    defaultCeilingHeight: floor.defaultCeilingHeight,
    nodes,
  })
  return nodes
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
 * Module-scope so the deriver closure stays under its line cap, like `roomNodesFor`.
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

/**
 * A cached wall node plus the inputs it was built from. The wall cache is keyed
 * on the `Wall` alone, but the node also copies the floor's id and
 * `defaultCeilingHeight`. A ceiling-height edit replaces the floor and keeps
 * the same wall objects, and the same wall objects can move under another
 * floor, so both values are compared explicitly to avoid serving a stale node.
 */
interface CachedWallNode {
  floorId: string
  defaultCeilingHeight: number
  node: WallSceneNode
}

/**
 * Derives a wall's scene node, reusing the cached node while the wall
 * reference, the floor's id, and the floor's `defaultCeilingHeight` are all
 * unchanged. Otherwise it derives a new node and caches it. Module-scope so the
 * deriver closure stays under its line cap, like `roomNodesFor`.
 */
function wallNodeFor(
  wallCache: WeakMap<Wall, CachedWallNode>,
  floor: Floor,
  wall: Wall,
): WallSceneNode {
  const cached = wallCache.get(wall)
  if (
    cached !== undefined &&
    cached.floorId === floor.id &&
    cached.defaultCeilingHeight === floor.defaultCeilingHeight
  ) {
    return cached.node
  }
  const node = deriveWallNode(floor, wall)
  wallCache.set(wall, { floorId: floor.id, defaultCeilingHeight: floor.defaultCeilingHeight, node })
  return node
}

/**
 * A cached furniture node plus the id of the floor that held the piece. The
 * furniture cache is keyed on the `FurnitureInstance` alone, but the node copies
 * the floor's id, and the same piece can move under another floor, so the id is
 * compared explicitly. The id is compared, never the floor object: a new floor
 * object with the same id reuses the node.
 */
interface CachedFurnitureNode {
  floorId: string
  node: FurnitureSceneNode
}

/**
 * Derives a piece's scene node, reusing the cached node while the piece
 * reference and the floor's id are unchanged. Otherwise it derives a new node
 * and caches it. Module-scope so the deriver closure stays under its line cap,
 * like `wallNodeFor`.
 */
function furnitureNodeFor(
  furnitureCache: WeakMap<FurnitureInstance, CachedFurnitureNode>,
  floor: Floor,
  item: FurnitureInstance,
): FurnitureSceneNode {
  const cached = furnitureCache.get(item)
  if (cached !== undefined && cached.floorId === floor.id) {
    return cached.node
  }
  const node = deriveFurnitureNode(floor, item)
  furnitureCache.set(item, { floorId: floor.id, node })
  return node
}

/**
 * Builds a stateful deriver that memoizes each floor's, wall's, room's,
 * opening's, stair's, and furniture's scene nodes by the source object's
 * reference. This is the entity-keyed dirty tracking from
 * the design specification, sections 6.1 and 6.10: re-deriving reuses cached
 * nodes for entities whose reference is unchanged and rebuilds only replaced
 * ones. It pairs with the immutable-update handler convention, where an edited
 * floor or wall becomes a new object while untouched ones keep their reference.
 * The floor cache and the stair cache are keyed on the whole source (the `Floor`
 * object, the `project.stairs` array), so they store the node alone and compare
 * nothing. The cut room entry is keyed on the floor's uncut room nodes and compares the
 * shapes that cut them. The other four entries each store every value that their node reads
 * and that their key does not capture, and compare it on a hit: the wall entry
 * compares the floor's id and `defaultCeilingHeight`; the room entry, the floor's
 * id, `defaultCeilingHeight`, and the plan geometry's rooms; the opening entry, the floor's id, the host wall reference, the
 * owning wall's thickness, and the room side; the furniture entry, the floor's id.
 * Each registered element kind's node deriver is made once here, so a kind that caches its
 * nodes, such as the chimney kind, keeps its cache from one project to the next.
 * The WeakMaps are keyed by the source object so dropped entities do not leak.
 */
export function createSceneGraphDeriver(
  kinds: ElementKindRegistry = BUILTIN_ELEMENT_KINDS,
): (project: Project) => SceneGraph {
  const floorCache = new WeakMap<Floor, SceneNode>()
  const wallCache = new WeakMap<Wall, CachedWallNode>()
  const roomCache = new WeakMap<readonly Wall[], CachedRoomNodes>()
  const cutRoomCache = new WeakMap<readonly RoomSceneNode[], CachedCutRoomNodes>()
  const stairCache = new WeakMap<readonly Stair[], StairSceneNode[]>()
  const openingCache = new WeakMap<Opening, CachedOpeningNode>()
  const furnitureCache = new WeakMap<FurnitureInstance, CachedFurnitureNode>()
  const kindDerivers = createKindNodeDerivers(kinds)
  const planGeometryOfFloor = createPlanGeometryDeriver()
  const placedBodiesOfFloors = createPlacedBodiesDeriver()

  const derivations: SceneNodeDerivations = {
    ...PURE_NODE_DERIVATIONS,
    floorNode: (floor) => getOrCreate(floorCache, floor, () => deriveFloorNode(floor)),
    wallNode: (floor, wall) => wallNodeFor(wallCache, floor, wall),
    planGeometry: (floor, records) => planGeometryOfFloor(floor, records),
    roomNodes: (floor, geometry, cutShapes) =>
      cutRoomNodesFor(cutRoomCache, roomNodesFor(roomCache, { floor, geometry }), cutShapes),
    openingNodes: (floor, rooms, geometry) =>
      openingNodesFor(openingCache, { floor, geometry }, rooms),
    stairNodes: (project) =>
      getOrCreate(stairCache, project.stairs, () => deriveStairNodes(project)),
    furnitureNode: (floor, item) => furnitureNodeFor(furnitureCache, floor, item),
    placedBodies: (project) => placedBodiesOfFloors(project),
  }

  return (project) => assembleSceneGraph(project, derivations, kindDerivers)
}
