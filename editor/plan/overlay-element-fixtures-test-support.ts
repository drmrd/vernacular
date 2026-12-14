import {
  createFloor,
  linePath,
  porchSceneNode,
  roofSceneNode,
  type ChimneySceneNode,
  type DimensionSceneNode,
  type FurnitureSceneNode,
  type OpeningSceneNode,
  type Point,
  type RoomSceneNode,
  type SceneGraph,
  type StairSceneNode,
  type UnderlaySceneNode,
  type WallSceneNode,
} from '../../core'
import { SAMPLE_PORCH_CONTEXT, samplePorch } from '../../core/porch/porch-samples-test-support'
import { HIP_KINDS, sampleRoof } from '../../core/roof/roof-samples-test-support'
import { sceneGraph, sceneNode } from '../../core/scene/scene-node-test-support'

export const PLAN_FLOOR_ID = 'g'
export const WALL_LENGTH_MM = 3000
export const ROOM_AREA_MM2 = 12_000_000
export const OPENING_WIDTH_MM = 900
export const DIMENSION_LENGTH_MM = 2500
export const DIMENSION_OFFSET_MM = 100
const L_SHAPED_VERTEX_COUNT = 6
const L_SHAPED_VERTEX_SUM: Point = { x: 10_000, y: 8000 }
/** The vertex mean of the L-shaped room, which is not the center of its bounds (2000, 1500). */
export const L_SHAPED_ROOM_CENTROID: Point = {
  x: L_SHAPED_VERTEX_SUM.x / L_SHAPED_VERTEX_COUNT,
  y: L_SHAPED_VERTEX_SUM.y / L_SHAPED_VERTEX_COUNT,
}

const WALL_THICKNESS_MM = 114
const OPENING_HEIGHT_MM = 2040
const HALF_SIDE_MM = 100
const STACK_CENTER: Point = { x: 1000, y: 1000 }
const ROOM_POLYGON: Point[] = [
  { x: 0, y: 0 },
  { x: 4000, y: 0 },
  { x: 4000, y: 3000 },
  { x: 0, y: 3000 },
]

export function wallNode(): WallSceneNode {
  return sceneNode<WallSceneNode>({
    id: 'wall:w1',
    kind: 'wall',
    floorId: PLAN_FLOOR_ID,
    path: linePath({ x: 0, y: 0 }, { x: WALL_LENGTH_MM, y: 0 }),
    thickness: WALL_THICKNESS_MM,
  })
}

export function roomNode(name?: string, holes?: Point[][]): RoomSceneNode {
  return sceneNode<RoomSceneNode>({
    id: 'room:r1',
    kind: 'room',
    floorId: PLAN_FLOOR_ID,
    polygon: ROOM_POLYGON,
    clearPolygon: ROOM_POLYGON,
    area: ROOM_AREA_MM2,
    ...(name === undefined ? {} : { name }),
    ...(holes === undefined ? {} : { holes }),
  })
}

export function lShapedRoomNode(): RoomSceneNode {
  const polygon: Point[] = [
    { x: 0, y: 0 },
    { x: 4000, y: 0 },
    { x: 4000, y: 1000 },
    { x: 1000, y: 1000 },
    { x: 1000, y: 3000 },
    { x: 0, y: 3000 },
  ]
  return sceneNode<RoomSceneNode>({
    id: 'room:r2',
    kind: 'room',
    floorId: PLAN_FLOOR_ID,
    polygon,
    clearPolygon: polygon,
    area: 6_000_000,
  })
}

export function windowNode(): OpeningSceneNode {
  return sceneNode<OpeningSceneNode>({
    id: 'opening:o1',
    kind: 'opening',
    floorId: PLAN_FLOOR_ID,
    type: 'double-hung-window',
    center: { x: 1500, y: 0 },
    along: { x: 1, y: 0 },
    normal: { x: 0, y: 1 },
    width: OPENING_WIDTH_MM,
    height: OPENING_HEIGHT_MM,
    sillHeight: 0,
    hostThickness: WALL_THICKNESS_MM,
    orientation: { hinge: 'start', facing: 'positive' },
  })
}

export function dimensionNode(): DimensionSceneNode {
  return sceneNode<DimensionSceneNode>({
    id: 'dimension:d1',
    kind: 'dimension',
    floorId: PLAN_FLOOR_ID,
    start: { x: 0, y: 0 },
    end: { x: DIMENSION_LENGTH_MM, y: 0 },
    offset: DIMENSION_OFFSET_MM,
    length: DIMENSION_LENGTH_MM,
  })
}

/** One segment of a stack; the same stack appears once on each floor it crosses. */
export function stackNode(stackId: string, floorId: string): ChimneySceneNode {
  const corners = [
    { x: STACK_CENTER.x - HALF_SIDE_MM, y: STACK_CENTER.y - HALF_SIDE_MM },
    { x: STACK_CENTER.x + HALF_SIDE_MM, y: STACK_CENTER.y - HALF_SIDE_MM },
    { x: STACK_CENTER.x + HALF_SIDE_MM, y: STACK_CENTER.y + HALF_SIDE_MM },
    { x: STACK_CENTER.x - HALF_SIDE_MM, y: STACK_CENTER.y + HALF_SIDE_MM },
  ] as ChimneySceneNode['corners']
  return sceneNode<ChimneySceneNode>(
    {
      id: `chimney:${stackId}:${floorId}`,
      kind: 'chimney',
      chimneyId: stackId,
      floorId,
      corners,
      bottom: 0,
      top: 6000,
      surface: { kind: 'chimney', chimneyId: stackId },
      roofOver: false,
    },
    { kind: 'chimney', id: stackId },
  )
}

const roofFloor = createFloor('Ground', { id: 'f1', elevation: 0, defaultCeilingHeight: 2700 })

export function hipRoofNode() {
  return roofSceneNode(sampleRoof(HIP_KINDS), roofFloor)
}

export function frontPorchNode() {
  return porchSceneNode(samplePorch({ name: 'Front porch' }), {
    floor: createFloor('Ground', {
      id: 'floor-1',
      elevation: SAMPLE_PORCH_CONTEXT.floor.elevation,
      defaultCeilingHeight: SAMPLE_PORCH_CONTEXT.floor.defaultCeilingHeight,
    }),
    gradeElevation: SAMPLE_PORCH_CONTEXT.gradeElevation,
  })
}

export function straightStairNode(): StairSceneNode {
  return sceneNode<StairSceneNode>({
    id: 'stair:s1',
    kind: 'stair',
    floorId: PLAN_FLOOR_ID,
    wellFloorId: 'upper',
    runType: 'straight',
    position: { x: 2000, y: 2000 },
    width: 900,
    length: 3000,
    rotation: 0,
  })
}

/** An armchair that carries no name of its own, so its label comes from the catalog. */
export function unnamedArmchairNode(): FurnitureSceneNode {
  return sceneNode<FurnitureSceneNode>({
    id: 'furniture:f2',
    kind: 'furniture',
    floorId: PLAN_FLOOR_ID,
    footprintCorners: [
      { x: 800, y: 500 },
      { x: 1000, y: 500 },
      { x: 1000, y: 700 },
      { x: 800, y: 700 },
    ],
    elevationZ: 0,
    height: 700,
    assetRef: { scope: 'user', contentHash: 'catalog-armchair' },
  })
}

export function namedArmchairNode(): FurnitureSceneNode {
  return sceneNode<FurnitureSceneNode>({
    id: 'furniture:f1',
    kind: 'furniture',
    floorId: PLAN_FLOOR_ID,
    footprintCorners: [
      { x: 500, y: 500 },
      { x: 700, y: 500 },
      { x: 700, y: 700 },
      { x: 500, y: 700 },
    ],
    elevationZ: 0,
    height: 700,
    assetRef: { scope: 'user', contentHash: 'h' },
    name: 'Reading Nook Chair',
  })
}

export function tracedUnderlayNode(): UnderlaySceneNode {
  return sceneNode<UnderlaySceneNode>({
    id: 'underlay:u1',
    kind: 'underlay',
    floorId: PLAN_FLOOR_ID,
    source: { kind: 'raster', image: { scope: 'project', contentHash: 'abc' } },
    width: 200,
    height: 200,
    placement: { offset: { x: 0, y: 2000 }, millimetersPerPixel: 10, rotation: 0 },
    opacity: 1,
    visible: true,
  })
}

/** A wall, a named room, a window, and a dimension, then one of every other element kind. */
export function graphOfEveryKind(): SceneGraph {
  return sceneGraph({
    walls: [wallNode()],
    rooms: [roomNode('Kitchen')],
    openings: [windowNode()],
    dimensions: [dimensionNode()],
    stairs: [straightStairNode()],
    furniture: [namedArmchairNode()],
    underlays: [tracedUnderlayNode()],
    elements: {
      chimney: [stackNode('stack', PLAN_FLOOR_ID)],
      roof: [hipRoofNode()],
      porch: [frontPorchNode()],
    },
  })
}
