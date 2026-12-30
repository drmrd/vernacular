import type {
  DerivationContext,
  ElementKindRegistry,
  NodeDeriver,
  RoomCutShape,
} from '../elements/element-kind'
import type { ElementSceneNode } from '../elements/element-scene-node'
import { floorBelowOf } from '../model/floor-above'
import { resolveGradeElevation } from '../model/site'
import type { Floor, FurnitureInstance, Project } from '../model/types'
import type { WallCover } from '../roof/wall-cover'
import type { FloorPlanGeometry } from '../topology/floor-plan-geometry'
import { floorStructureDepthOverFloorBelow } from './floor-slab'
import type { PlacedBodiesOfProject } from './overlapping-roof-bodies'
import type {
  DimensionSceneNode,
  FurnitureSceneNode,
  OpeningSceneNode,
  RoomSceneNode,
  SceneGraph,
  SceneNode,
  StairSceneNode,
  UnderlaySceneNode,
  WallSceneNode,
} from './scene-graph'
import { sceneGraphOf } from './scene-graph-of'
import { wallsOnFloor, type WallCoverOnFloor, type WallOnFloor } from './wall-top-cut'

/** What the room nodes of one floor are derived from. */
export interface FloorRoomSource {
  readonly floor: Floor
  readonly geometry: FloorPlanGeometry
  /** The `floorStructureDepthOverFloorBelow` of the floor. */
  readonly floorStructureDepth: number | undefined
  /** The rooms of the floor that the depth reaches down to, empty when no floor lies below. */
  readonly roomsBelow: FloorPlanGeometry['rooms']
}

/** One list for every floor with no floor below, so a cache can compare it by reference. */
const NO_ROOMS: FloorPlanGeometry['rooms'] = []

/**
 * How the scene graph derives each kind of node. The pure projection supplies one
 * function per kind; the memoized deriver replaces members with cached ones.
 */
export interface SceneNodeDerivations {
  readonly floorNode: (floor: Floor) => SceneNode
  /** The wall nodes of a floor before a roof cuts them. */
  readonly wallNodes: (floor: Floor) => WallSceneNode[]
  readonly cutWallNode: (wall: WallOnFloor, covers: readonly WallCoverOnFloor[]) => WallSceneNode
  readonly planGeometry: (floor: Floor, records: Project['roomRecords']) => FloorPlanGeometry
  readonly roomNodes: (
    source: FloorRoomSource,
    cutShapes: readonly RoomCutShape[],
  ) => RoomSceneNode[]
  readonly underlayNodes: (floor: Floor) => UnderlaySceneNode[]
  readonly openingNodes: (
    floor: Floor,
    rooms: readonly RoomSceneNode[],
    geometry: FloorPlanGeometry,
  ) => OpeningSceneNode[]
  readonly dimensionNodes: (floor: Floor) => DimensionSceneNode[]
  readonly stairNodes: (project: Project) => StairSceneNode[]
  readonly furnitureNode: (floor: Floor, item: FurnitureInstance) => FurnitureSceneNode
  readonly placedBodies: (project: Project) => PlacedBodiesOfProject
}

/**
 * The node deriver of one registered element kind, made once and kept under the kind's id, with
 * the cut each of its nodes makes in the rooms and the surface it puts over walls.
 */
export interface KindNodeDeriver {
  readonly id: string
  readonly derive: NodeDeriver<ElementSceneNode>
  readonly roomCut: (node: ElementSceneNode) => RoomCutShape | undefined
  readonly wallCover: (node: ElementSceneNode) => WallCover | undefined
}

/** Calls `createNodeDeriver` once for each kind, so a deriver that caches keeps its cache. */
export function createKindNodeDerivers(kinds: ElementKindRegistry): readonly KindNodeDeriver[] {
  return kinds.kinds.map((kind) => ({
    id: kind.id,
    derive: kind.createNodeDeriver(),
    roomCut: (node) => kind.roomCut?.(node),
    wallCover: (node) => kind.wallCover?.(node),
  }))
}

function deriveElementsOfKinds(
  project: Project,
  kindDerivers: readonly KindNodeDeriver[],
  context: DerivationContext,
): Record<string, readonly ElementSceneNode[]> {
  return Object.fromEntries(kindDerivers.map(({ id, derive }) => [id, derive(project, context)]))
}

function roomCutsOf(
  elements: Record<string, readonly ElementSceneNode[]>,
  kindDerivers: readonly KindNodeDeriver[],
): RoomCutShape[] {
  return kindDerivers.flatMap(({ id, roomCut }) =>
    (elements[id] ?? []).flatMap((node) => roomCut(node) ?? []),
  )
}

/** The surfaces that the elements put over walls, each with the elevation of its host floor. */
function wallCoversOf(
  floors: readonly Floor[],
  elements: Record<string, readonly ElementSceneNode[]>,
  kindDerivers: readonly KindNodeDeriver[],
): WallCoverOnFloor[] {
  const coversWithFloorId = kindDerivers.flatMap(({ id, wallCover }) =>
    (elements[id] ?? []).flatMap((node) => {
      const pieces = wallCover(node)
      return pieces === undefined ? [] : [{ floorId: node.floorId, pieces }]
    }),
  )
  return floors.flatMap(({ id, elevation }) =>
    coversWithFloorId
      .filter(({ floorId }) => floorId === id)
      .map(({ pieces }) => ({ elevation, pieces })),
  )
}

function cutShapesOn(floor: Floor, shapes: readonly RoomCutShape[]): RoomCutShape[] {
  return shapes.filter(({ floorId }) => floorId === floor.id)
}

/** What the rooms of each floor are derived from, in floor order. */
function floorRoomSourcesOf(
  { floors, roomRecords }: Project,
  planGeometryOf: SceneNodeDerivations['planGeometry'],
): FloorRoomSource[] {
  const floorsWithGeometry = floors.map((floor) => ({
    floor,
    geometry: planGeometryOf(floor, roomRecords),
  }))
  return floorsWithGeometry.map(({ floor, geometry }) => {
    const belowId = floorBelowOf(floors, floor)
    const below = floorsWithGeometry.find((candidate) => candidate.floor.id === belowId)
    return {
      floor,
      geometry,
      floorStructureDepth: floorStructureDepthOverFloorBelow(floors, floor),
      roomsBelow: below?.geometry.rooms ?? NO_ROOMS,
    }
  })
}

/**
 * Assembles a scene graph from a project with the given derivations. This is the
 * one place that lists the fields of a `SceneGraph`; both the pure projection and
 * the memoized deriver call it. Each member is called through an arrow so the
 * array index of `map` never reaches a derivation as a second argument. The elements
 * come before the rooms and the walls, because their footprints cut the rooms and the roofs among
 * them cut the wall tops.
 */
export function assembleSceneGraph(
  project: Project,
  derive: SceneNodeDerivations,
  kindDerivers: readonly KindNodeDeriver[],
): SceneGraph {
  const roomSources = floorRoomSourcesOf(project, derive.planGeometry)
  const planGeometry = roomSources.map(({ geometry }) => geometry)
  const elements = deriveElementsOfKinds(project, kindDerivers, {
    planGeometry,
    placedBodies: derive.placedBodies(project),
  })
  const roomCuts = roomCutsOf(elements, kindDerivers)
  const wallCovers = wallCoversOf(project.floors, elements, kindDerivers)
  const roomsByFloor = roomSources.map((source) =>
    derive.roomNodes(source, cutShapesOn(source.floor, roomCuts)),
  )
  return sceneGraphOf({
    nodes: project.floors.map((floor) => derive.floorNode(floor)),
    walls: roomSources.flatMap(({ floor, geometry }) =>
      wallsOnFloor(floor, derive.wallNodes(floor), geometry.network).map((wall) =>
        derive.cutWallNode(wall, wallCovers),
      ),
    ),
    rooms: roomsByFloor.flat(),
    underlays: project.floors.flatMap((floor) => derive.underlayNodes(floor)),
    openings: roomSources.flatMap(({ floor, geometry }, index) =>
      derive.openingNodes(floor, roomsByFloor[index] ?? [], geometry),
    ),
    dimensions: project.floors.flatMap((floor) => derive.dimensionNodes(floor)),
    stairs: derive.stairNodes(project),
    furniture: project.floors.flatMap((floor) =>
      floor.furniture.map((item) => derive.furnitureNode(floor, item)),
    ),
    gradeElevation: resolveGradeElevation(project.site),
    planGeometry,
    elements,
  })
}
