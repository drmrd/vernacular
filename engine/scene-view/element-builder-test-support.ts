import * as THREE from 'three'

import type { ElementSceneNode, SceneNode } from '../../core'
import type { MaterialProvider } from '../materials/material-provider'
import type { FloorBuildContext } from './element-builder'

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
