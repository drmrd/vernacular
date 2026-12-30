import type { FacetWall } from '../bay/bay-expansion'
import { BUILTIN_ELEMENT_KINDS } from '../elements/builtin-kinds'
import type { ElementKindRegistry } from '../elements/element-kind'
import type { ElementSceneNode } from '../elements/element-scene-node'
import type { PlanEdge } from '../geometry/ring-edges'
import type { WallPath } from '../geometry/wall-path'
import type { AssetReference } from '../model/asset-reference'
import { furnitureFootprintCorners } from '../model/furniture-footprint'
import type { WallCover } from '../roof/wall-cover'
import { bayOfFacet } from './bay-parts'
import { effectiveWallThickness } from './construction-profile'
import { deriveDimensionNodesForFloor } from './dimension-node'
import type { FloorFields } from './floor-fields'
import { openingsWithHosts, type OpeningWithHost } from './opening-hosts'
import { openingProjection } from './opening-projection'
import { withRoomSide } from './opening-room-side'
import { placedBodiesOfProject } from './overlapping-roof-bodies'
import { cutRoomNode, type RoomCut } from './room-cut'
import { roomNodesFromPlanGeometry, withSidesOverCeiling } from './room-nodes'
import type { OutlineWallFace } from './room-outline-stretches'
import { assembleSceneGraph, createKindNodeDerivers } from './scene-graph-assembly'
import type { SceneNodeDerivations } from './scene-graph-assembly'
import { deriveWallNodesForFloor } from './wall-node'
import { cutWallNode } from './wall-top-cut'
import type {
  Floor,
  FurnitureFit,
  FurnitureInstance,
  Opening,
  OpeningOrientation,
  Point,
  Project,
  Stair,
  StairRunType,
  Underlay,
  UnderlayPlacement,
  UnderlaySource,
  Wall,
} from '../model/types'
import { deriveFloorPlanGeometry } from '../topology/floor-plan-geometry'
import type { FloorPlanGeometry } from '../topology/floor-plan-geometry'
import { deriveOpeningGeometry } from '../topology/openings'
import type { OpenStretch } from '../topology/open-stretches'

export { roomNodesFromPlanGeometry } from './room-nodes'

export {
  deriveDimensionNode,
  deriveDimensionNodesForFloor,
  DIMENSION_NODE_PREFIX,
} from './dimension-node'

export { deriveWallNode, WALL_NODE_PREFIX } from './wall-node'

// Kind-prefixed ids keep node ids globally unique within the scene graph.
export const FLOOR_NODE_PREFIX = 'floor:'
export const UNDERLAY_NODE_PREFIX = 'underlay:'
export const OPENING_NODE_PREFIX = 'opening:'
export const STAIR_NODE_PREFIX = 'stair:'
export const FURNITURE_NODE_PREFIX = 'furniture:'

export interface SceneNode {
  id: string
  kind: 'floor'
  name: string
  elevation: number
}

export interface WallSceneNode extends ElementSceneNode {
  kind: 'wall'
  path: WallPath
  thickness: number
  /**
   * Per-wall height in floor-plan units. Nodes from `deriveWallNode` always
   * carry it, sourced from the host floor's `defaultCeilingHeight`. It is
   * optional because hand-built `WallSceneNode` literals (chiefly the 2D
   * editor's fixtures) omit it; `wallHeight` supplies the
   * `DEFAULT_CEILING_HEIGHT_MM` fallback for those literal-built nodes.
   */
  height?: number
  /**
   * The wall's ConstructionProfileRegistry id when it carries one; resolved to a
   * footprint thickness by `effectiveWallThickness`.
   */
  constructionProfile?: string
  /** The stretches where a bay of the floor opens the wall; absent on a wall with no bay. */
  openStretches?: readonly OpenStretch[]
  /** The id of the wall that a facet of a bay stands in; absent on a drawn wall. */
  hostWallId?: string
  /**
   * Where a roof is below the flat top of the wall (ADR-0297): convex pieces with the heights of the
   * roof above the host floor. Absent on a wall that no roof cuts. `height` stays the flat height.
   */
  topCut?: WallCover
  /**
   * The roofing of each roof that passes over the wall and is lower than its flat top anywhere, on
   * the wall and beside it, with heights above the host floor. Each roof is whole and apart from the
   * others, because it can pass over one end of the wall and only end against the rest: a stone of
   * an opening stands out under the roofs that pass over the wall behind it. Nothing else reads
   * this, and the wall builder leaves it out when it compares walls. Absent where no roof that
   * passes over the wall is lower.
   */
  roofBelowTop?: readonly WallCover[]
}

export interface RoomSceneNode extends ElementSceneNode {
  kind: 'room'
  polygon: Point[]
  /** The thickness-aware clear-area polygon from the derived room. */
  clearPolygon: Point[]
  /**
   * The boundary at the bounding walls' outer faces (the gross-area boundary):
   * the mirror of `clearPolygon`, sourced from the derived room's
   * `outerPolygon`. It is optional because hand-built `RoomSceneNode` literals
   * (chiefly fixtures) omit it; the floor-slab builder supplies a
   * `clearPolygon` fallback for those literal-built nodes.
   */
  outerPolygon?: Point[]
  area: number
  /**
   * The depth in millimeters of the floor structure under the room, down to the wall tops of the
   * floor below; a gap under 50 mm gives the `DEFAULT_FLOOR_SLAB_THICKNESS_MM` placeholder. A
   * project's scene graph omits it when no floor lies below. `deriveRoomNodesForFloor` omits it
   * for every floor.
   */
  slabThickness?: number
  name?: string
  /** The id of the room record the room is bound to; absent for a room with no record. */
  recordId?: string
  /** True for a room with no roof over it, such as a courtyard; absent otherwise. */
  openToSky?: boolean
  /** Interior void rings in floor-plan space, mirroring the derived room's holes. */
  holes?: Point[][]
  /**
   * Outer faces of the walls of each room inside this one, mirroring the derived room's
   * `clearHoles`; the voids of `clearPolygon` and `outerPolygon`. A node made by hand with `holes`
   * only uses those.
   */
  clearHoles?: Point[][]
  /**
   * The stretches of `outerPolygon` with another room of the floor just outside them: inside that
   * room's `outerPolygon` and in none of its `clearHoles`. Absent when there are none.
   */
  readonly sharedSides?: readonly PlanEdge[]
  /**
   * The stretches of `outerPolygon` that lie over a ceiling of the floor below: inside the
   * `clearPolygon` of a room there that is not open to the sky, not along its edge, and in none of
   * its `clearHoles`. Absent when there are none, and on every node of `deriveRoomNodesForFloor`.
   */
  readonly sidesOverCeiling?: readonly PlanEdge[]
  /**
   * The stretches of `outerPolygon` that run along the outward face of a wall of the room, in its
   * direction, each with that face. A side on the center line of a wall between two rooms, the step
   * between two walls of different thickness, and a custom outline have none. Absent when there are
   * none, on a floor with no floor below it, and on every node of `deriveRoomNodesForFloor`.
   */
  readonly outerWallFaces?: readonly OutlineWallFace[]
  /** What element footprints leave of the room; absent when none overlaps it. */
  readonly cut?: RoomCut
  /**
   * Ceiling height in floor-plan units. Nodes from `deriveRoomNodesForFloor`
   * always carry it, sourced from the host floor's `defaultCeilingHeight`. It is
   * optional because hand-built `RoomSceneNode` literals (chiefly fixtures) omit
   * it; `ceilingHeight` supplies the `DEFAULT_CEILING_HEIGHT_MM` fallback for
   * those literal-built nodes.
   */
  ceilingHeight?: number
}

export interface UnderlaySceneNode extends ElementSceneNode {
  kind: 'underlay'
  source: UnderlaySource
  width: number
  height: number
  placement: UnderlayPlacement
  opacity: number
  visible: boolean
}

export interface OpeningSceneNode extends ElementSceneNode, Pick<Opening, 'sill' | 'lintel'> {
  kind: 'opening'
  /** ElementType id, category 'opening'. */
  type: string
  center: Point
  along: Point
  normal: Point
  width: number
  height: number
  sillHeight: number
  /**
   * Effective thickness of the wall that owns the stretch at the opening's center.
   */
  hostThickness: number
  /**
   * Height of the wall that hosts the opening, in millimeters above the floor. Nodes from
   * `deriveOpeningNode` always carry it; a hand-built node without it has no limit.
   */
  hostHeight?: number
  orientation: OpeningOrientation
  /**
   * Id of the authored host wall, which sets the opening's position and direction.
   * Nodes from `deriveOpeningNode` always carry it. It is optional because
   * hand-built `OpeningSceneNode` literals (chiefly fixtures) omit it; the
   * opening-to-edge resolver treats its absence as an opening it cannot place.
   */
  hostWallId?: string
  /**
   * Derived, never stored: the sign of `normal` that points into the room at the opening's center,
   * from openingRoomSide. Omitted when both sides or neither side of the wall lie in a room there.
   * A hung window puts its lower sash on this side; `orientation.facing` decides when it is absent.
   */
  roomSide?: OpeningOrientation['facing']
  /** True on the one door that is the project's main entrance. Absent on every other opening. */
  entrance?: true
  /** Millimeters the opening stands out from the outer face of its wall; see openingProjection. */
  projection?: number
}

export interface DimensionSceneNode extends ElementSceneNode {
  kind: 'dimension'
  start: Point
  end: Point
  offset: number
  length: number
}

export interface StairSceneNode extends ElementSceneNode {
  kind: 'stair'
  runType: StairRunType
  position: Point
  width: number
  length: number
  rotation: number
  wellFloorId: string
}

export interface FurnitureSceneNode extends ElementSceneNode {
  kind: 'furniture'
  /** Plan-space mm corners from furnitureFootprintCorners(position, rotation, footprint). */
  footprintCorners: [Point, Point, Point, Point]
  /** Box base, mm above the floor. */
  elevationZ: number
  /** Box rises to elevationZ + height, mm. */
  height: number
  /** Content-addressed reference to this piece's asset, for the model loader. */
  assetRef: AssetReference
  /** The user-set display name; absent when the user never named the item. */
  name?: string
  /** How the model fills the box; absent when the piece has no stored fit. */
  fit?: FurnitureFit
}

export interface SceneGraph {
  nodes: SceneNode[]
  walls: WallSceneNode[]
  rooms: RoomSceneNode[]
  underlays: UnderlaySceneNode[]
  openings: OpeningSceneNode[]
  dimensions: DimensionSceneNode[]
  stairs: StairSceneNode[]
  furniture: FurnitureSceneNode[]
  /**
   * Ground-surface grade datum in millimeters for this projection. Optional so
   * hand-built literals omit it; `deriveSceneGraph` always sets it and readers
   * default to the 0 datum. Callers that narrow the graph forward this field so
   * the underground filter and the engine ground plane read the right datum.
   */
  gradeElevation?: number
  /**
   * The plan geometry of each floor, in floor order. Optional so hand-built literals omit it; both
   * scene graph entry points always set it, and the room nodes read their rooms from it.
   */
  planGeometry?: FloorPlanGeometry[]
  /**
   * Every non-empty array of element nodes under its kind id. The entries are the same array
   * objects as the named fields. Build a graph with `sceneGraphOf`, never by spreading a graph
   * and replacing a field, so this map stays in step with the fields.
   */
  elements: Readonly<Record<string, readonly ElementSceneNode[]>>
}

export function deriveFloorNode(floor: Floor): SceneNode {
  return {
    id: `${FLOOR_NODE_PREFIX}${floor.id}`,
    kind: 'floor',
    name: floor.name,
    elevation: floor.elevation,
  }
}

/** The model id of the floor a floor node stands for. */
export function floorIdOf(floorNode: SceneNode): string {
  return floorNode.id.slice(FLOOR_NODE_PREFIX.length)
}

export function deriveUnderlayNode(
  floor: FloorFields<'id'>,
  underlay: Underlay,
): UnderlaySceneNode {
  return {
    id: `${UNDERLAY_NODE_PREFIX}${underlay.id}`,
    kind: 'underlay',
    element: { kind: 'underlay', id: underlay.id },
    floorId: floor.id,
    source: underlay.source,
    width: underlay.width,
    height: underlay.height,
    placement: underlay.placement,
    opacity: underlay.opacity,
    visible: underlay.visible,
  }
}

export function deriveUnderlayNodesForFloor(floor: Floor): UnderlaySceneNode[] {
  return floor.underlays.map((underlay) => deriveUnderlayNode(floor, underlay))
}

export function deriveOpeningNode(
  floor: FloorFields<'id' | 'defaultCeilingHeight'>,
  opening: Opening,
  hostWall: Wall | FacetWall,
): OpeningSceneNode {
  const geometry = deriveOpeningGeometry(opening, hostWall)
  const projection = openingProjection(opening)
  return {
    id: `${OPENING_NODE_PREFIX}${opening.id}`,
    kind: 'opening',
    element: bayOfFacet(hostWall) ?? { kind: 'opening', id: opening.id },
    floorId: floor.id,
    hostWallId: hostWall.id,
    type: opening.type,
    center: geometry.center,
    along: geometry.along,
    normal: geometry.normal,
    width: geometry.width,
    height: opening.height,
    sillHeight: opening.sillHeight,
    hostThickness: effectiveWallThickness(hostWall),
    hostHeight: floor.defaultCeilingHeight,
    orientation: opening.orientation,
    ...(opening.entrance === true ? { entrance: true } : {}),
    ...(projection === undefined ? {} : { projection }),
    ...(opening.sill && { sill: opening.sill }),
    ...(opening.lintel && { lintel: opening.lintel }),
  }
}

export function projectOpeningNode(
  floor: FloorFields<'id' | 'defaultCeilingHeight'>,
  { opening, hostWall, thickness }: OpeningWithHost,
  rooms: readonly RoomSceneNode[],
): OpeningSceneNode {
  const node = deriveOpeningNode(floor, opening, hostWall)
  node.hostThickness = thickness
  return withRoomSide(node, rooms)
}

export function deriveOpeningNodesForFloor(
  floor: Floor,
  rooms: readonly RoomSceneNode[],
  geometry = deriveFloorPlanGeometry(floor),
): OpeningSceneNode[] {
  return openingsWithHosts(floor, geometry).map((hosted) =>
    projectOpeningNode(floor, hosted, rooms),
  )
}

export function deriveFurnitureNode(
  floor: FloorFields<'id'>,
  item: FurnitureInstance,
): FurnitureSceneNode {
  return {
    id: `${FURNITURE_NODE_PREFIX}${item.id}`,
    kind: 'furniture',
    element: { kind: 'furniture', id: item.id },
    floorId: floor.id,
    footprintCorners: furnitureFootprintCorners(item.position, item.rotation, item.footprint),
    elevationZ: item.elevationZ,
    height: item.height,
    assetRef: item.assetRef,
    // Omit the optional name when absent; exactOptionalPropertyTypes rejects
    // assigning an explicit undefined to the optional field.
    ...(item.name !== undefined && { name: item.name }),
    ...(item.fit !== undefined && { fit: item.fit }),
  }
}

/**
 * The floor's room nodes before any element cuts them, so `area` is the uncut area. It sees one
 * floor, so it omits `slabThickness` and `sidesOverCeiling` for every floor, also one with a floor
 * below. A project's scene graph sets them there, the thickness in millimeters, with the placeholder
 * for a gap under 50 mm.
 */
export function deriveRoomNodesForFloor(
  floor: Floor,
  records?: Project['roomRecords'],
): RoomSceneNode[] {
  return roomNodesFromPlanGeometry(floor, deriveFloorPlanGeometry(floor, { records }))
}

export function deriveStairNode(stair: Stair): StairSceneNode {
  return {
    id: `${STAIR_NODE_PREFIX}${stair.id}`,
    kind: 'stair',
    element: { kind: 'stair', id: stair.id },
    floorId: stair.connection.fromFloorId,
    runType: stair.runType,
    position: stair.position,
    width: stair.width,
    length: stair.length,
    rotation: stair.rotation,
    wellFloorId: stair.connection.toFloorId,
  }
}

/**
 * The pure derivation of each kind of node. The memoized deriver spreads this set
 * and replaces the members it caches, so a new member falls back to the pure
 * function until it opts into a cache.
 */
export const PURE_NODE_DERIVATIONS: SceneNodeDerivations = {
  floorNode: deriveFloorNode,
  wallNodes: deriveWallNodesForFloor,
  cutWallNode,
  planGeometry: (floor, records) => deriveFloorPlanGeometry(floor, { records }),
  roomNodes: ({ floor, geometry, floorStructureDepth, roomsBelow }, cutShapes) =>
    roomNodesFromPlanGeometry(floor, geometry, floorStructureDepth).map((room) =>
      cutRoomNode(withSidesOverCeiling(room, roomsBelow), cutShapes),
    ),
  underlayNodes: deriveUnderlayNodesForFloor,
  openingNodes: deriveOpeningNodesForFloor,
  dimensionNodes: deriveDimensionNodesForFloor,
  stairNodes: (project) => project.stairs.map(deriveStairNode),
  furnitureNode: deriveFurnitureNode,
  placedBodies: placedBodiesOfProject,
}

/** Pure projection of the project model into a normalized scene graph. */
export function deriveSceneGraph(
  project: Project,
  kinds: ElementKindRegistry = BUILTIN_ELEMENT_KINDS,
): SceneGraph {
  return assembleSceneGraph(project, PURE_NODE_DERIVATIONS, createKindNodeDerivers(kinds))
}
