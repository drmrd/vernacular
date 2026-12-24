import * as THREE from 'three'

import {
  CHIMNEY_KIND_ID,
  createChimney,
  createEmptyProject,
  createFloor,
  createWall,
  type Point,
  type Project,
  type SceneGraph,
} from '../../core'

import { BUILTIN_ELEMENT_BUILDERS } from './builtin-builders'
import { createSceneView, type SceneView } from './scene-view'
import { builtObjects } from './scene-view-test-support'

export const BASEMENT = 'basement'
export const GROUND = 'ground'
export const UPPER = 'upper'
export const TOP = 'top'
export const BASEMENT_ELEVATION_MM = -3000
export const UPPER_ELEVATION_MM = 3000
export const TOP_ELEVATION_MM = 6000
export const STACK_SIZE_MM = 610
export const STACK_CENTER: Point = { x: 5000, y: 2000 }
export const HOUSE_DEPTH_MM = 4000
export const AREA_PRECISION = 3
// A face lies above its base by the inset of ADR-0150 at most this far, a hundred times less than a visible gap.
export const FACE_BAND_MM = 1

const RAY_START_BELOW_MM = 500
const CORNERS_PER_TRIANGLE = 3
// Two heights this close are one level; a mesh holds its heights as 32-bit numbers.
const LEVEL_MM = 0.001

export function walls(prefix: string, width: number) {
  const corners: Point[] = [
    { x: 0, y: 0 },
    { x: width, y: 0 },
    { x: width, y: HOUSE_DEPTH_MM },
    { x: 0, y: HOUSE_DEPTH_MM },
  ]
  return corners.map((corner, index) =>
    createWall(corner, corners[(index + 1) % corners.length]!, { id: `${prefix}-${index}` }),
  )
}

/** The floors of the house, in the order given, each with its elevation and walls `width` wide, and one stack from `baseFloorId`. */
export function houseOf(
  floors: readonly { id: string; elevation: number; width: number; ceiling?: number }[],
  baseFloorId: string,
): Project {
  const project = createEmptyProject({
    name: 'House',
    units: 'metric',
    period: 'victorian',
    appVersion: '0.1.0',
  })
  return {
    ...project,
    floors: floors.map(({ id, elevation, width, ceiling }) =>
      createFloor(id, {
        id,
        elevation,
        walls: walls(id, width),
        ...(ceiling === undefined ? {} : { defaultCeilingHeight: ceiling }),
      }),
    ),
    chimneys: [
      createChimney({
        id: 'stack',
        position: STACK_CENTER,
        width: STACK_SIZE_MM,
        depth: STACK_SIZE_MM,
        baseFloorId,
      }),
    ],
  }
}

/** A scene view built with the built-in builders and holding `graph`, with its matrices current. */
export function viewOf(graph: SceneGraph): SceneView {
  const view = createSceneView({ builders: BUILTIN_ELEMENT_BUILDERS })
  view.update({ graph, edgeOverlay: false, showRoof: true })
  view.frameDrawn()
  view.root.updateMatrixWorld(true)
  return view
}

export type WorldTriangle = readonly [THREE.Vector3, THREE.Vector3, THREE.Vector3]

function worldTrianglesOf(mesh: THREE.Mesh): WorldTriangle[] {
  const positions = mesh.geometry.getAttribute('position')
  const index = mesh.geometry.getIndex()
  const count = index === null ? positions.count : index.count
  const vertexAt = (corner: number): THREE.Vector3 =>
    new THREE.Vector3()
      .fromBufferAttribute(positions, index === null ? corner : index.getX(corner))
      .applyMatrix4(mesh.matrixWorld)
  return Array.from({ length: count / CORNERS_PER_TRIANGLE }, (_, triangle) => [
    vertexAt(triangle * CORNERS_PER_TRIANGLE),
    vertexAt(triangle * CORNERS_PER_TRIANGLE + 1),
    vertexAt(triangle * CORNERS_PER_TRIANGLE + 2),
  ])
}

/** The triangles of the stacks in the view, in world space. */
export function stackTriangles(view: SceneView): WorldTriangle[] {
  const triangles: WorldTriangle[] = []
  for (const object of builtObjects(view.root)) {
    if (object.userData.element.kind !== CHIMNEY_KIND_ID) continue
    object.traverse((child) => {
      if (child instanceof THREE.Mesh) triangles.push(...worldTrianglesOf(child))
    })
  }
  return triangles
}

const normalOf = ([a, b, c]: WorldTriangle): THREE.Vector3 =>
  new THREE.Vector3().subVectors(b, a).cross(new THREE.Vector3().subVectors(c, a))

/** The triangles that lie flat from the world height up to `FACE_BAND_MM` above it and face down. */
export function downFacingAt(triangles: readonly WorldTriangle[], height: number): WorldTriangle[] {
  return triangles.filter(
    (triangle) =>
      triangle.every(
        (vertex) => vertex.y >= height - LEVEL_MM && vertex.y <= height + FACE_BAND_MM,
      ) &&
      Math.abs(triangle[0].y - triangle[1].y) < LEVEL_MM &&
      Math.abs(triangle[0].y - triangle[2].y) < LEVEL_MM &&
      normalOf(triangle).y < 0,
  )
}

export const areaOf = (triangles: readonly WorldTriangle[]): number =>
  triangles.reduce((sum, triangle) => sum + normalOf(triangle).length() / 2, 0)

export function covers(triangles: readonly WorldTriangle[], point: Point): boolean {
  return triangles.some((triangle) => {
    const sides = [0, 1, 2].map((corner) => {
      const from = triangle[corner]!
      const to = triangle[(corner + 1) % CORNERS_PER_TRIANGLE]!
      return (to.x - from.x) * (-point.y - from.z) - (to.z - from.z) * (point.x - from.x)
    })
    return sides.every((side) => side >= 0) || sides.every((side) => side <= 0)
  })
}

export interface UpwardHit {
  /** Whether the surface belongs to a chimney stack. */
  readonly ofStack: boolean
  /** The surface kind its mesh carries, such as `room-ceiling`. */
  readonly surface: string | undefined
  readonly distance: number
  readonly facesDown: boolean
}

const isStackObject = (object: THREE.Object3D | null): boolean =>
  object !== null &&
  (object.userData.element?.kind === CHIMNEY_KIND_ID || isStackObject(object.parent))

/** What a ray that goes straight up from `RAY_START_BELOW_MM` under `height` at the plan point hits, nearest first. */
export function upwardHits(view: SceneView, at: Point, height: number): UpwardHit[] {
  const origin = new THREE.Vector3(at.x, height - RAY_START_BELOW_MM, -at.y)
  const raycaster = new THREE.Raycaster(origin, new THREE.Vector3(0, 1, 0))
  return raycaster.intersectObject(view.root, true).map((hit) => ({
    ofStack: isStackObject(hit.object),
    surface: hit.object.userData.surface?.kind,
    distance: hit.distance,
    facesDown:
      hit.face !== null &&
      hit.face !== undefined &&
      hit.face.normal.clone().transformDirection(hit.object.matrixWorld).y < 0,
  }))
}
