// The partitioned house with a border on the ceiling of its left room, its rooms as the room
// builder of the 3D view builds them, and what their ceilings draw.

import * as THREE from 'three'

import { deriveSceneGraph, type Project, type RoomSceneNode } from '../../core'
import { pointInPolygon } from '../../core/geometry/polygon'
import { border } from '../../core/scene/finish-region-ceiling-covers-test-support'
import type { MaterialProvider } from '../materials/material-provider'
import type { FloorBuildContext } from '../scene-view/element-builder'
import { floorContext, nodesOfKinds, onlyObject } from '../scene-view/element-builder-test-support'
import { roomBuilder } from '../scene-view/room-element-builder'

import { EAST_POINT, WEST_POINT, partitionedHouse } from './indoor-wall-faces-test-support'
import { trianglesOf, type DrawnTriangle } from './outdoor-wall-faces-test-support'
import { addRegion } from './region-wall-sections-test-support'

/** The left room is 3850 by 5850 inside its walls. */
export const LEFT_CEILING_CM2 = 225_225
/** The left ceiling less a rectangle 900 mm narrower and shorter. */
export const BORDER_CM2 = 79_200

/** A house whose left room has a border of 450 mm on its ceiling. */
export function borderHouse() {
  const project = partitionedHouse()
  const region = addRegion(project, { id: 'cornice', part: border() })
  return { project, region }
}

/** The graph of the house, and the two rooms of its story. */
export function roomsOf(project: Project) {
  const graph = deriveSceneGraph(project)
  const roomAt = (point: typeof WEST_POINT): RoomSceneNode =>
    graph.rooms.find((room) => pointInPolygon(point, room.clearPolygon))!
  return { graph, left: roomAt(WEST_POINT), right: roomAt(EAST_POINT) }
}

export interface RoomBuild {
  materials: MaterialProvider
  /** The regions the view draws with; by default those of the project. */
  regions?: Project['finishRegions']
}

/** What the view hands the room builder for the only floor of the project. */
export function roomContext(project: Project, build: RoomBuild): FloorBuildContext {
  const { materials, regions = project.finishRegions } = build
  const { graph } = roomsOf(project)
  return {
    ...floorContext(materials),
    floor: graph.nodes.find(({ kind }) => kind === 'floor')!,
    paint: project.paint,
    planGeometry: graph.planGeometry![0],
    nodesOf: nodesOfKinds({ wall: graph.walls, room: graph.rooms, opening: graph.openings }),
    finishRegions: regions,
  }
}

/** The object the room builder gives for one room of the project. */
export function builtRoom(project: Project, room: RoomSceneNode, build: RoomBuild): THREE.Group {
  const context = roomContext(project, build)
  return onlyObject(roomBuilder.reconcile([room], context, undefined)) as THREE.Group
}

/** The name `RecordingProvider` gives the material of a ceiling, which is drawn in the `base` role. */
const CEILING_PREFIX = 'base|'

export function ceilingTriangles(room: THREE.Object3D): DrawnTriangle[] {
  room.updateMatrixWorld(true)
  return trianglesOf(room as THREE.Group).filter(({ material }) =>
    material.startsWith(CEILING_PREFIX),
  )
}

/** The mesh of the ceiling of a built room. */
export function ceilingMeshOf(room: THREE.Object3D): THREE.Mesh {
  const mesh = room.children.find(
    (child): child is THREE.Mesh =>
      child instanceof THREE.Mesh &&
      [child.material].flat().some(({ name }) => name.startsWith(CEILING_PREFIX)),
  )
  if (mesh === undefined) throw new Error('the room has no ceiling mesh')
  return mesh
}

/** The area of the triangle as seen from below; negative when it faces up. */
function areaFromBelowMm2({ corners }: DrawnTriangle): number {
  const [a, b, c] = corners as [THREE.Vector3, THREE.Vector3, THREE.Vector3]
  const normal = new THREE.Vector3().subVectors(b, a).cross(new THREE.Vector3().subVectors(c, a))
  return -normal.y / 2
}

const MM2_PER_CM2 = 100

/** The area of ceiling that each material draws, counting only what faces down into the room. */
export function ceilingAreas(room: THREE.Object3D): Record<string, number> {
  const areas: Record<string, number> = {}
  for (const triangle of ceilingTriangles(room)) {
    areas[triangle.material] = (areas[triangle.material] ?? 0) + areaFromBelowMm2(triangle)
  }
  return Object.fromEntries(
    Object.entries(areas).map(([material, area]) => [material, Math.round(area / MM2_PER_CM2)]),
  )
}
