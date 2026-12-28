import { BUILTIN_ELEMENT_KINDS } from '../elements/builtin-kinds'
import type { ElementKindRegistry, RoomCutShape } from '../elements/element-kind'
import { cachedByFloorFields, copyFloorFields, sameFloorFields } from './floor-fields'
import type { FloorFields } from './floor-fields'
import { openingsWithHosts } from './opening-hosts'
import { createPlacedBodiesDeriver } from './overlapping-roof-bodies'
import { openingRoomSide } from './opening-room-side'
import { cutRoomNode, roomCutKey } from './room-cut'
import {
  PURE_NODE_DERIVATIONS,
  deriveDimensionNode,
  deriveFloorNode,
  deriveFurnitureNode,
  projectOpeningNode,
  deriveStairNode,
  deriveUnderlayNode,
  deriveWallNode,
} from './scene-graph'
import { roomNodesFromPlanGeometry, withSidesOverCeiling } from './room-nodes'
import { assembleSceneGraph, createKindNodeDerivers } from './scene-graph-assembly'
import type { FloorRoomSource, SceneNodeDerivations } from './scene-graph-assembly'
import type { Floor, Opening, Project, Stair, Wall } from '../model/types'
import { getOrCreate } from '../topology/get-or-create'
import { createPlanGeometryDeriver, type FloorPlanGeometry } from '../topology/floor-plan-geometry'
import { deriveWallNodesForFloor, type WallNodeDeriver } from './wall-node'
import { cutWallNode, type WallCoverOnFloor } from './wall-top-cut'
import type { FacetWall } from '../bay/bay-expansion'
import type {
  OpeningSceneNode,
  RoomSceneNode,
  SceneGraph,
  SceneNode,
  StairSceneNode,
  WallSceneNode,
} from './scene-graph'

const ROOM_FLOOR_FIELDS = ['id', 'defaultCeilingHeight'] as const
const OPENING_FLOOR_FIELDS = ['id', 'defaultCeilingHeight'] as const
const WALL_FLOOR_FIELDS = ['id', 'defaultCeilingHeight'] as const

/**
 * Cached room nodes, with no cut and no sides over a ceiling yet, plus the inputs
 * they were built from. The room cache is keyed on `floor.walls`, not the floor, so
 * an edit that yields a new `Floor` but keeps the same walls array (such as an
 * opening edit) reuses the rooms.
 * Three inputs are not captured by the walls key: the plan geometry's `rooms`
 * reference (a new records list binds new ids over the same walls, and a bay
 * changes the room behind it), the floor's id and ceiling height, which each
 * room node copies, and the depth of the floor structure under the floor.
 */
interface CachedRoomNodes {
  floor: FloorFields<(typeof ROOM_FLOOR_FIELDS)[number]>
  rooms: FloorPlanGeometry['rooms']
  floorStructureDepth: number | undefined
  nodes: RoomSceneNode[]
}

/**
 * The opening node plus the inputs it was derived against: the id and the ceiling height of the
 * floor that held it, the host-wall reference, and the room nodes.
 */
interface CachedOpeningNode {
  floor: FloorFields<(typeof OPENING_FLOOR_FIELDS)[number]>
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
 * references, the owning stretch's thickness, the floor's id and ceiling height, and the opening's
 * room side are unchanged. The room side holds while the floor's room-node array is the same
 * reference as when the node was cached, or while openingRoomSide(cachedNode, rooms) still equals
 * cachedNode.roomSide (then the new array is remembered). Otherwise it derives a new node, so a
 * view that reuses a 3D group by node reference rebuilds a window when its side or the top of its
 * wall changes. A replaced host wall changes the opening geometry without changing the opening
 * reference, so the cache compares the host wall too.
 */
function cachedOpeningNodes(): SceneNodeDerivations['openingNodes'] {
  const cache = new WeakMap<Opening, CachedOpeningNode>()
  return (floor, rooms, geometry) =>
    openingsWithHosts(floor, geometry).map((hosted) => {
      const { opening, hostWall, thickness } = hosted
      const cached = cache.get(opening)
      if (
        cached !== undefined &&
        sameFloorFields(cached.floor, floor, OPENING_FLOOR_FIELDS) &&
        cached.hostWall === hostWall &&
        cached.node.hostThickness === thickness &&
        roomSideHolds(cached, rooms)
      ) {
        return cached.node
      }
      const copy = copyFloorFields(floor, OPENING_FLOOR_FIELDS)
      const node = projectOpeningNode(copy, hosted, rooms)
      cache.set(opening, { floor: copy, hostWall, rooms, node })
      return node
    })
}

/**
 * Derives a floor's room nodes with no cut and no sides over a ceiling yet, reusing the cached
 * nodes while the floor's walls array, the plan geometry's `rooms` reference,
 * the floor's id and ceiling height, and the depth under the floor are all unchanged.
 * Keying on `floor.walls` lets an edit that yields a new floor with the same walls
 * (an opening edit) reuse the rooms, while a record edit still rebuilds them.
 */
function cachedRoomNodes(): (source: FloorRoomSource) => RoomSceneNode[] {
  const cache = new WeakMap<readonly Wall[], CachedRoomNodes>()
  return ({ floor, geometry, floorStructureDepth }) => {
    const cached = cache.get(floor.walls)
    if (
      cached !== undefined &&
      cached.rooms === geometry.rooms &&
      cached.floorStructureDepth === floorStructureDepth &&
      sameFloorFields(cached.floor, floor, ROOM_FLOOR_FIELDS)
    ) {
      return cached.nodes
    }
    const copy = copyFloorFields(floor, ROOM_FLOOR_FIELDS)
    const nodes = roomNodesFromPlanGeometry(copy, geometry, floorStructureDepth)
    cache.set(floor.walls, { floor: copy, rooms: geometry.rooms, floorStructureDepth, nodes })
    return nodes
  }
}

/** The room nodes with their sides over a ceiling, plus the rooms below and the key of those sides. */
interface CachedRoomNodesOverCeilings {
  roomsBelow: FloorPlanGeometry['rooms']
  sidesKey: string
  nodes: RoomSceneNode[]
}

/**
 * Gives a floor's room nodes their sides over a ceiling of the floor below, reusing the nodes while
 * the nodes without those sides are the same. An edit below brings a new list of rooms, and then the
 * sides are read again and compared by value, so an edit that leaves them as they are keeps the nodes.
 */
function cachedRoomNodesOverCeilings(): (
  roomNodes: readonly RoomSceneNode[],
  roomsBelow: FloorPlanGeometry['rooms'],
) => RoomSceneNode[] {
  const cache = new WeakMap<readonly RoomSceneNode[], CachedRoomNodesOverCeilings>()
  return (roomNodes, roomsBelow) => {
    const cached = cache.get(roomNodes)
    if (cached?.roomsBelow === roomsBelow) return cached.nodes
    const derived = roomNodes.map((room) => withSidesOverCeiling(room, roomsBelow))
    const sidesKey = JSON.stringify(derived.map((room) => room.sidesOverCeiling))
    const nodes = cached?.sidesKey === sidesKey ? cached.nodes : derived
    cache.set(roomNodes, { roomsBelow, sidesKey, nodes })
    return nodes
  }
}

/** The room nodes after the cut, plus the key of the shapes that cut them. */
interface CachedCutRoomNodes {
  cutShapesKey: string
  nodes: RoomSceneNode[]
}

/**
 * Cuts a floor's room nodes, reusing the cut nodes while the uncut nodes, every footprint corner,
 * and which ceilings each top rises through are unchanged. The shapes come in new arrays on each
 * derivation, so they are compared by value. The uncut nodes carry the ceiling heights that the tops
 * are measured against.
 */
function cutRoomNodesFor(
  cutRoomCache: WeakMap<readonly RoomSceneNode[], CachedCutRoomNodes>,
  uncutNodes: readonly RoomSceneNode[],
  cutShapes: readonly RoomCutShape[],
): RoomSceneNode[] {
  const cutShapesKey = roomCutKey(uncutNodes, cutShapes)
  const cached = cutRoomCache.get(uncutNodes)
  if (cached?.cutShapesKey === cutShapesKey) return cached.nodes
  const nodes = uncutNodes.map((room) => cutRoomNode(room, cutShapes))
  cutRoomCache.set(uncutNodes, { cutShapesKey, nodes })
  return nodes
}

/**
 * A wall node, the fields of its floor that it was derived from, and the open stretches of its
 * wall.
 */
interface CachedWallNode {
  floor: FloorFields<(typeof WALL_FLOOR_FIELDS)[number]>
  openStretches: WallSceneNode['openStretches']
  node: WallSceneNode
}

/**
 * Derives the node of a drawn wall or of a facet of a bay, and keeps it while the wall is the same
 * object, the listed fields of its floor have the same values, and the bays give the wall the same
 * list of open stretches. A bay edit replaces the floor and keeps the same wall objects, so the open
 * stretches are compared as well.
 */
function cachedWallNodes(): WallNodeDeriver {
  const cache = new WeakMap<Wall | FacetWall, CachedWallNode>()
  return (floor, wall, openStretches) => {
    const cached = cache.get(wall)
    if (
      cached !== undefined &&
      sameFloorFields(cached.floor, floor, WALL_FLOOR_FIELDS) &&
      cached.openStretches === openStretches
    ) {
      return cached.node
    }
    const copy = copyFloorFields(floor, WALL_FLOOR_FIELDS)
    const node = deriveWallNode(copy, wall, openStretches)
    cache.set(wall, { floor: copy, openStretches, node })
    return node
  }
}

/** The wall node after the cut, the key of what the roofs give it, and what that was last read from. */
interface CachedCutWallNode {
  elevation: number
  thickestWall: number
  groundKey: string
  covers: readonly WallCoverOnFloor[]
  roofKey: string
  node: WallSceneNode
}

/** Whether both lists hold the same arrays of pieces at the same elevations, in the same order. */
function sameCovers(
  before: readonly WallCoverOnFloor[],
  after: readonly WallCoverOnFloor[],
): boolean {
  return (
    before.length === after.length &&
    before.every(
      ({ elevation, pieces }, index) =>
        elevation === after[index]?.elevation && pieces === after[index]?.pieces,
    )
  )
}

/**
 * Gives a wall node its cut, and keeps the cut node while the node without the cut is the same
 * object and the cut and the roofs that go below its flat top, each whole, have the same values.
 * They are not worked out again while the elevation and the thickest wall of the floor, the ground
 * of the wall, and the covers are as before. Otherwise they come in new arrays, so they are compared
 * by value.
 */
function cachedCutWallNodes(): SceneNodeDerivations['cutWallNode'] {
  const cache = new WeakMap<WallSceneNode, CachedCutWallNode>()
  return (wall, covers) => {
    const { elevation, thickestWall } = wall
    const groundKey = JSON.stringify(wall.ground)
    const cached = cache.get(wall.node)
    if (
      cached?.elevation === elevation &&
      cached.thickestWall === thickestWall &&
      cached.groundKey === groundKey &&
      sameCovers(cached.covers, covers)
    ) {
      return cached.node
    }
    const derived = cutWallNode(wall, covers)
    const roofKey = JSON.stringify([derived.topCut, derived.roofBelowTop])
    const node = cached?.roofKey === roofKey ? cached.node : derived
    cache.set(wall.node, { elevation, thickestWall, groundKey, covers, roofKey, node })
    return node
  }
}

/**
 * Builds a stateful deriver that memoizes each element's scene node by the source object's
 * reference. This is the entity-keyed dirty tracking from
 * the design specification, sections 6.1 and 6.10: re-deriving reuses cached
 * nodes for entities whose reference is unchanged and rebuilds only replaced
 * ones. It pairs with the immutable-update handler convention, where an edited
 * floor or wall becomes a new object while untouched ones keep their reference.
 *
 * A node also depends on exactly the floor fields that its derivation takes as input, and the
 * cache compares those fields by value. The derivation reads a copy of them, so it cannot read a
 * field that the cache does not compare: a node is never stale, and a node whose inputs did not
 * change keeps its identity, with no notice from whoever changed the project. The room entry also
 * compares the plan geometry's rooms, the depth under the floor, and the sides over a ceiling of the
 * floor below, the wall entry the open stretches of its wall, the cut of its top, and the roofs that
 * go below its flat top, each whole, and the opening entry its host wall, the owning wall's
 * thickness, and the room side.
 *
 * Each registered element kind's node deriver is made once here, so a kind that caches its
 * nodes, such as the chimney kind, keeps its cache from one project to the next.
 * The WeakMaps are keyed by the source object so dropped entities do not leak.
 */
export function createSceneGraphDeriver(
  kinds: ElementKindRegistry = BUILTIN_ELEMENT_KINDS,
): (project: Project) => SceneGraph {
  const floorCache = new WeakMap<Floor, SceneNode>()
  const cutRoomCache = new WeakMap<readonly RoomSceneNode[], CachedCutRoomNodes>()
  const stairsCache = new WeakMap<readonly Stair[], StairSceneNode[]>()
  const stairCache = new WeakMap<Stair, StairSceneNode>()
  const kindDerivers = createKindNodeDerivers(kinds)
  const planGeometryOfFloor = createPlanGeometryDeriver()
  const placedBodiesOfFloors = createPlacedBodiesDeriver()
  const plainRoomNodes = cachedRoomNodes()
  const roomNodesOverCeilings = cachedRoomNodesOverCeilings()
  const wallNode = cachedWallNodes()
  const underlayNode = cachedByFloorFields(['id'], deriveUnderlayNode)
  const dimensionNode = cachedByFloorFields(['id'], deriveDimensionNode)
  const stairNode = (stair: Stair) => getOrCreate(stairCache, stair, () => deriveStairNode(stair))

  const derivations: SceneNodeDerivations = {
    ...PURE_NODE_DERIVATIONS,
    floorNode: (floor) => getOrCreate(floorCache, floor, () => deriveFloorNode(floor)),
    wallNodes: (floor) => deriveWallNodesForFloor(floor, wallNode),
    cutWallNode: cachedCutWallNodes(),
    planGeometry: (floor, records) => planGeometryOfFloor(floor, records),
    roomNodes: (source, cutShapes) => {
      const uncutNodes = roomNodesOverCeilings(plainRoomNodes(source), source.roomsBelow)
      return cutRoomNodesFor(cutRoomCache, uncutNodes, cutShapes)
    },
    openingNodes: cachedOpeningNodes(),
    underlayNodes: (floor) => floor.underlays.map((underlay) => underlayNode(floor, underlay)),
    dimensionNodes: (floor) => floor.dimensions.map((item) => dimensionNode(floor, item)),
    stairNodes: ({ stairs }) => getOrCreate(stairsCache, stairs, () => stairs.map(stairNode)),
    furnitureNode: cachedByFloorFields(['id'], deriveFurnitureNode),
    placedBodies: (project) => placedBodiesOfFloors(project),
  }

  return (project) => assembleSceneGraph(project, derivations, kindDerivers)
}
