import * as THREE from 'three'

import {
  furnitureFootprintCorners,
  type ElementSceneNode,
  type FurnitureSceneNode,
  type OpeningSceneNode,
  type RoomSceneNode,
  type SceneNode,
} from '../../core'
import { sceneNode } from '../../core/scene/scene-node-test-support'
import type { MaterialProvider } from '../materials/material-provider'
import type { FloorBuildContext, KindBuild } from './element-builder'

export interface ThingNode extends ElementSceneNode {
  height: number
}

export function thingNode(id: string, height = 0): ThingNode {
  return { id, kind: 'thing', element: { kind: 'thing', id }, floorId: 'floor-1', height }
}

export function fakeMaterials(): MaterialProvider {
  return {} as MaterialProvider
}

export function nodesOfKinds(
  nodesByKind: Readonly<Record<string, readonly ElementSceneNode[]>>,
): FloorBuildContext['nodesOf'] {
  return <Node extends ElementSceneNode>(kindId: string) =>
    (nodesByKind[kindId] ?? []) as readonly Node[]
}

export function floorContext(
  materials: MaterialProvider = fakeMaterials(),
  nodesByKind: Readonly<Record<string, readonly ElementSceneNode[]>> = {},
  edgeOverlay = false,
): FloorBuildContext {
  return {
    floor: { id: 'floor-1', kind: 'floor' } as unknown as SceneNode,
    materials,
    paint: {} as FloorBuildContext['paint'],
    images: undefined,
    models: undefined,
    edgeOverlay,
    planGeometry: undefined,
    nodesOf: nodesOfKinds(nodesByKind),
  }
}

export function namedObject(name: string): THREE.Object3D {
  const object = new THREE.Group()
  object.name = name
  return object
}

export interface ObjectStructure {
  type: string
  entityId: unknown
  position: number[]
  quaternion: number[]
  scale: number[]
  vertices: number[] | undefined
  materialNames: string[]
}

function vertexPositions(object: THREE.Object3D): number[] | undefined {
  if (!(object instanceof THREE.Mesh)) return undefined
  const attribute = (object.geometry as THREE.BufferGeometry).getAttribute('position')
  return Array.from(attribute.array)
}

function materialNamesOf(object: THREE.Object3D): string[] {
  if (!(object instanceof THREE.Mesh)) return []
  const materials: THREE.Material[] = Array.isArray(object.material)
    ? object.material
    : [object.material as THREE.Material]
  return materials.map((material) => material.name)
}

/** What matters about a built object tree: shape, ids, transforms, vertices, and material roles. */
export function structureOf(root: THREE.Object3D): ObjectStructure[] {
  const structure: ObjectStructure[] = []
  root.traverse((object) =>
    structure.push({
      type: object.type,
      entityId: object.userData.entityId,
      position: object.position.toArray(),
      quaternion: object.quaternion.toArray(),
      scale: object.scale.toArray(),
      vertices: vertexPositions(object),
      materialNames: materialNamesOf(object),
    }),
  )
  return structure
}

/** The one object a per-node build holds, or a thrown error when it holds another count. */
export function onlyObject(build: KindBuild): THREE.Object3D {
  const [object, ...rest] = build.group.children
  if (object === undefined || rest.length > 0) {
    throw new Error(`expected exactly one built object, found ${build.group.children.length}`)
  }
  return object
}

const ROOM_SPAN = 4000
const ROOM_INSET = 60
const ROOM_CEILING = 2400
export const WIDENED_ROOM_SPAN = 5000

function squareOutline(span: number, inset = 0): RoomSceneNode['polygon'] {
  return [
    { x: inset, y: inset },
    { x: span - inset, y: inset },
    { x: span - inset, y: span - inset },
    { x: inset, y: span - inset },
  ]
}

/** A square room whose arrays are fresh on every call, so two calls share no reference. */
export function squareRoomNode(span = ROOM_SPAN): RoomSceneNode {
  const clear = span - 2 * ROOM_INSET
  return sceneNode<RoomSceneNode>({
    id: 'room:parlor',
    kind: 'room',
    floorId: 'floor-1',
    polygon: squareOutline(span),
    clearPolygon: squareOutline(span, ROOM_INSET),
    area: clear * clear,
    ceilingHeight: ROOM_CEILING,
  })
}

const DOOR_WIDTH = 900
const DOOR_HEIGHT = 2032
const DOOR_CENTER_X = 1000
const HOST_THICKNESS = 120

/** A single-swing door hosted in a wall; a new object on every call. */
export function doorNode(): OpeningSceneNode {
  return sceneNode<OpeningSceneNode>({
    id: 'opening:front-door',
    kind: 'opening',
    floorId: 'floor-1',
    type: 'single-swing-door',
    center: { x: DOOR_CENTER_X, y: 0 },
    along: { x: 1, y: 0 },
    normal: { x: 0, y: 1 },
    width: DOOR_WIDTH,
    height: DOOR_HEIGHT,
    sillHeight: 0,
    hostThickness: HOST_THICKNESS,
    orientation: { hinge: 'start', facing: 'positive' },
    hostWallId: 'south',
  })
}

export const CHAIR_CONTENT_HASH = 'chair-hash'
const CHAIR_SIDE = 500
const CHAIR_HEIGHT = 900

/** A chair-sized furniture piece with a fixed asset hash; a new object on every call. */
export function chairNode(): FurnitureSceneNode {
  return sceneNode<FurnitureSceneNode>({
    id: 'furniture:chair',
    kind: 'furniture',
    floorId: 'floor-1',
    footprintCorners: furnitureFootprintCorners({ x: 0, y: 0 }, 0, {
      width: CHAIR_SIDE,
      depth: CHAIR_SIDE,
    }),
    elevationZ: 0,
    height: CHAIR_HEIGHT,
    assetRef: { scope: 'user', contentHash: CHAIR_CONTENT_HASH },
  })
}
