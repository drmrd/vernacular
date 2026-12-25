import * as THREE from 'three'

import {
  colorFromHex,
  deriveFloorPlanGeometry,
  deriveSceneGraph,
  outdoorFaces,
  solidTreatment,
  surfaceKey,
  type Floor,
  type Point,
  type Project,
  type SurfaceRef,
} from '../../core'
import {
  houseFloor,
  houseProject,
  houseWall,
  houseWalls,
} from '../../core/bay/bay-house-test-support'
import { materialGroups } from '../testing'

import { pickScene, type ScenePick } from './pick-scene'
import { buildFloorWalls } from './wall-builder'
import { RecordingProvider } from './recording-provider-test-support'
import { surfaceTableOf } from './wall-surface-table'
import { worldAt, worldDirection, worldTriangles } from './wall-winding-test-support'

export const STORY: SurfaceRef = { kind: 'story-exterior', floorId: 'ground' }

export const paintOn = (...refs: readonly SurfaceRef[]): Project['paint'] =>
  Object.fromEntries(
    refs.map((ref) => [surfaceKey(ref), solidTreatment(colorFromHex('#225588'), 'matte')]),
  )

/** The house with its south wall drawn from east to west, so that its outer face is its left. */
export function houseWithSouthTurned(): Floor {
  const [south, ...others] = houseWalls()
  const turned = houseWall('south', south!.end, south!.start)
  return houseFloor([], { walls: [turned, ...others] })
}

export interface Drawing {
  paint?: Project['paint']
  materials?: RecordingProvider
}

/** The walls of a story, built with the outdoor faces of that same story. */
export function cladWalls(floor: Floor, { paint, materials }: Drawing = {}): THREE.Group {
  const { walls, openings } = deriveSceneGraph(houseProject(floor))
  const faces = outdoorFaces(deriveFloorPlanGeometry(floor))
  const group = buildFloorWalls({
    walls,
    openings,
    materials: materials ?? new RecordingProvider(),
    outdoor: { faces, paint },
  })
  group.updateMatrixWorld(true)
  return group
}

export interface Look {
  from: Point
  toward: Point
  height?: number | undefined
}

const EYE_MM = 1300
/** Far enough from a wall face to start clear of it. */
const BACK_MM = 400

export const northward = (x: number, faceY: number, height?: number): Look => ({
  from: { x, y: faceY - BACK_MM },
  toward: { x: 0, y: 1 },
  height,
})
export const southward = (x: number, faceY: number, height?: number): Look => ({
  from: { x, y: faceY + BACK_MM },
  toward: { x: 0, y: -1 },
  height,
})
export const eastward = (faceX: number, y: number): Look => ({
  from: { x: faceX - BACK_MM, y },
  toward: { x: 1, y: 0 },
})
export const westward = (faceX: number, y: number): Look => ({
  from: { x: faceX + BACK_MM, y },
  toward: { x: -1, y: 0 },
})

const rayAlong = ({ from, toward, height = EYE_MM }: Look) =>
  new THREE.Raycaster(worldAt(from, height), worldDirection(toward))

/** What a click along the look picks: the element to select and the surface to paint. */
export const clicked = (group: THREE.Group, look: Look): ScenePick =>
  pickScene(rayAlong(look), group)

/** What the nearest wall along the look draws there: its material name, address, and coordinates. */
export function seen(group: THREE.Group, look: Look) {
  const [hit] = rayAlong(look).intersectObject(group, true)
  if (hit === undefined) {
    throw new Error(`expected a wall from ${look.from.x}, ${look.from.y}`)
  }
  const mesh = hit.object as THREE.Mesh
  const index = hit.face!.materialIndex
  return {
    material: [mesh.material].flat()[index]!.name,
    address: surfaceTableOf(mesh)?.[index],
    uv: hit.uv,
  }
}

export interface DrawnTriangle {
  corners: readonly THREE.Vector3[]
  material: string
}

/** Every triangle of the walls, in world space, with the name of the material it draws. */
export function trianglesOf(group: THREE.Group): DrawnTriangle[] {
  const meshes: THREE.Mesh[] = []
  group.traverse((object) => {
    if (object instanceof THREE.Mesh) meshes.push(object)
  })
  return meshes.flatMap((mesh) =>
    materialGroups(mesh.geometry).flatMap((range) => {
      const material = [mesh.material].flat()[range.materialIndex]!.name
      return worldTriangles(mesh, range).map(({ corners }) => ({ corners, material }))
    }),
  )
}
