import type {
  DerivationContext,
  ElementKindRegistry,
  NodeDeriver,
  RoomCutShape,
} from '../elements/element-kind'
import type { ElementSceneNode } from '../elements/element-scene-node'
import { resolveGradeElevation } from '../model/site'
import type { Floor, FurnitureInstance, Project, Wall } from '../model/types'
import type { FloorPlanGeometry } from '../topology/floor-plan-geometry'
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

/**
 * How the scene graph derives each kind of node. The pure projection supplies one
 * function per kind; the memoized deriver replaces members with cached ones.
 */
export interface SceneNodeDerivations {
  readonly floorNode: (floor: Floor) => SceneNode
  readonly wallNode: (floor: Floor, wall: Wall) => WallSceneNode
  readonly planGeometry: (floor: Floor, records: Project['roomRecords']) => FloorPlanGeometry
  readonly roomNodes: (
    floor: Floor,
    geometry: FloorPlanGeometry,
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
 * the cut each of its nodes makes in the rooms.
 */
export interface KindNodeDeriver {
  readonly id: string
  readonly derive: NodeDeriver<ElementSceneNode>
  readonly roomCut: (node: ElementSceneNode) => RoomCutShape | undefined
}

/**
 * Calls `createNodeDeriver` once for each kind, so a deriver that caches keeps its cache. The
 * stateful deriver gives the revisions that tell such a cache when a floor changed.
 */
export function createKindNodeDerivers(
  kinds: ElementKindRegistry,
  floorRevision?: DerivationContext['floorRevision'],
): readonly KindNodeDeriver[] {
  return kinds.kinds.map((kind) => {
    const derive = kind.createNodeDeriver()
    return {
      id: kind.id,
      derive:
        floorRevision === undefined
          ? derive
          : (project, context) => derive(project, { ...context, floorRevision }),
      roomCut: (node) => kind.roomCut?.(node),
    }
  })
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

function cutShapesOn(floor: Floor, shapes: readonly RoomCutShape[]): RoomCutShape[] {
  return shapes.filter(({ floorId }) => floorId === floor.id)
}

/**
 * Assembles a scene graph from a project with the given derivations. This is the
 * one place that lists the fields of a `SceneGraph`; both the pure projection and
 * the memoized deriver call it. Each member is called through an arrow so the
 * array index of `map` never reaches a derivation as a second argument. The elements
 * come before the rooms, because their footprints cut the rooms.
 */
export function assembleSceneGraph(
  project: Project,
  derive: SceneNodeDerivations,
  kindDerivers: readonly KindNodeDeriver[],
): SceneGraph {
  const floorsWithGeometry = project.floors.map((floor) => ({
    floor,
    geometry: derive.planGeometry(floor, project.roomRecords),
  }))
  const planGeometry = floorsWithGeometry.map(({ geometry }) => geometry)
  const elements = deriveElementsOfKinds(project, kindDerivers, {
    planGeometry,
    placedBodies: derive.placedBodies(project),
  })
  const roomCuts = roomCutsOf(elements, kindDerivers)
  const roomsByFloor = floorsWithGeometry.map(({ floor, geometry }) =>
    derive.roomNodes(floor, geometry, cutShapesOn(floor, roomCuts)),
  )
  return sceneGraphOf({
    nodes: project.floors.map((floor) => derive.floorNode(floor)),
    walls: project.floors.flatMap((floor) =>
      floor.walls.map((wall) => derive.wallNode(floor, wall)),
    ),
    rooms: roomsByFloor.flat(),
    underlays: project.floors.flatMap((floor) => derive.underlayNodes(floor)),
    openings: floorsWithGeometry.flatMap(({ floor, geometry }, index) =>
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
