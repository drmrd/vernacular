// The partitioned house with a wainscot in its left room, its walls as built with the covers of its
// finish regions, and what one long face of those walls draws.

import * as THREE from 'three'

import {
  addFinishRegion,
  builtinInteriorWallCoverings,
  colorFromHex,
  deriveSceneGraph,
  finishRegionRef,
  getEntry,
  solidTreatment,
  treatmentForPattern,
  wallFaceCovers,
  worldToPlan,
  type Floor,
  type Point,
  type Project,
  type RoomSurfaceRef,
  type SurfaceRef,
  type SurfaceTreatment,
  type WallFaceCovers,
} from '../../core'
import { houseFloor, houseProject, houseWalls } from '../../core/bay/bay-house-test-support'
import { roomNodeAt } from '../../core/commands/testing/room-finish-fixtures'
import { dispatcherFor } from '../../core/commands/testing/room-record-fixtures'
import type { FinishRegionPart } from '../../core/model/finish-regions'
import { bandPart } from '../../core/scene/finish-region-covers-test-support'
import type { MaterialProvider } from '../materials/material-provider'
import { materialGroups, readIndex, readPositions } from '../testing'

import {
  PARTITION,
  WEST_POINT,
  builtStoryWalls,
  finishRoomWalls,
} from './indoor-wall-faces-test-support'
import { trianglesOf } from './outdoor-wall-faces-test-support'
import { RecordingProvider } from './recording-provider-test-support'

export const PAPER = treatmentForPattern(
  getEntry(builtinInteriorWallCoverings, 'striped-wallpaper')!,
)
export const SAGE = solidTreatment(colorFromHex('#9aa583'), 'satin')

export interface RegionChoice {
  id?: string
  /** A point in the room the region belongs to. */
  at?: Point
  part?: FinishRegionPart
  treatment?: SurfaceTreatment
}

/** Adds a region to the room at the point, by default a wainscot of 900 mm in the left room. */
export function addRegion(project: Project, choice: RegionChoice = {}): SurfaceRef {
  const { id = 'wainscot', at = WEST_POINT, part = bandPart(), treatment = SAGE } = choice
  const floorId = project.floors[0]!.id
  const room = roomNodeAt(project, at, floorId)
  const region = { id, parts: [part], target: { kind: 'room' as const, room } }
  dispatcherFor(project).dispatch(addFinishRegion(region, treatment))
  return finishRegionRef(project.finishRegions!.at(-1)!)
}

export interface StoryRegionChoice {
  id?: string
  floorId?: string
  part?: FinishRegionPart
  treatment?: SurfaceTreatment
}

/** Adds a region to the outside of a story, by default a base of 900 mm on the first one. */
export function addStoryRegion(project: Project, choice: StoryRegionChoice = {}): SurfaceRef {
  const { id = 'base', floorId = project.floors[0]!.id, part = bandPart() } = choice
  const region = { id, parts: [part], target: { kind: 'story-exterior' as const, floorId } }
  dispatcherFor(project).dispatch(addFinishRegion(region, choice.treatment ?? SAGE))
  return finishRegionRef(project.finishRegions!.at(-1)!)
}

/** The house divided down the middle. */
export function dividedFloor(changes: Partial<Floor> = {}): Floor {
  return houseFloor([], { walls: [...houseWalls(), PARTITION], ...changes })
}

export interface WainscotHouse {
  project: Project
  /** The paper on the walls of the left room. */
  room: RoomSurfaceRef
  region: SurfaceRef
}

/** A house whose left room has a paper on its walls and a region over the paper. */
export function wainscotHouse(floor: Floor = dividedFloor(), choice?: RegionChoice): WainscotHouse {
  const project = houseProject(floor)
  const room = finishRoomWalls(project, choice?.at ?? WEST_POINT, PAPER)
  return { project, room, region: addRegion(project, choice) }
}

export function coversOf(project: Project): WallFaceCovers[] {
  const geometry = deriveSceneGraph(project).planGeometry![0]!
  const { finishRegions: regions, paint } = project
  const wallTopMm = project.floors[0]!.defaultCeilingHeight
  return wallFaceCovers({ geometry, wallTopMm, regions, paint })
}

export interface Building {
  materials?: MaterialProvider
  regions?: readonly WallFaceCovers[]
}

/** The walls of the story, built with the covers of its finish regions. */
export function wallsWithRegions(project: Project, building: Building = {}): THREE.Group {
  const { materials = new RecordingProvider(), regions = coversOf(project) } = building
  return builtStoryWalls(project, { materials, regions })
}

/** One long face of the house: the plan plane it lies in, and the stretch of it that is read. */
export interface FaceWindow {
  axis: 'x' | 'y'
  at: number
  from: number
  to: number
}

/** A corner on a face: its plan distance along the plane, and its height above the floor. */
export interface FaceCorner {
  along: number
  up: number
}

export interface FaceTriangle {
  material: string
  corners: FaceCorner[]
}

const ON_FACE_MM = 0.5

function liesOn(world: THREE.Vector3, face: FaceWindow): boolean {
  const plan = worldToPlan(world)
  const along = plan[face.axis === 'x' ? 'y' : 'x']
  return (
    Math.abs(plan[face.axis] - face.at) < ON_FACE_MM &&
    along > face.from - ON_FACE_MM &&
    along < face.to + ON_FACE_MM
  )
}

const VERTICES_PER_TRIANGLE = 3

/** The vertex numbers of one mesh that are drawn with a material, three to a triangle. */
function drawnVertices(mesh: THREE.Mesh, material: THREE.Material): number[][] {
  const geometry = mesh.geometry as THREE.BufferGeometry
  const index = readIndex(geometry)
  const drawn = index.length > 0 ? index : readPositions(geometry).map((_, vertex) => vertex)
  return materialGroups(geometry)
    .filter(({ materialIndex }) => [mesh.material].flat()[materialIndex] === material)
    .flatMap(({ start, count }) =>
      Array.from({ length: count / VERTICES_PER_TRIANGLE }, (_, triangle) => {
        const first = start + triangle * VERTICES_PER_TRIANGLE
        return drawn.slice(first, first + VERTICES_PER_TRIANGLE)
      }),
    )
}

/** The world positions and texture coordinates of what one material draws on a face. */
export function drawnWith(group: THREE.Group, material: THREE.Material, face: FaceWindow) {
  const positions: number[] = []
  const uvs: number[] = []
  group.traverse((object) => {
    if (!(object instanceof THREE.Mesh)) return
    const geometry = object.geometry as THREE.BufferGeometry
    const points = readPositions(geometry)
    const uv = geometry.getAttribute('uv')
    for (const triangle of drawnVertices(object, material)) {
      const corners = triangle.map((vertex) => {
        const { x, y, z } = points[vertex]!
        return new THREE.Vector3(x, y, z).applyMatrix4(object.matrixWorld)
      })
      if (!corners.every((corner) => liesOn(corner, face))) continue
      positions.push(...corners.flatMap((corner) => corner.toArray()))
      if (uv !== undefined) triangle.forEach((vertex) => uvs.push(uv.getX(vertex), uv.getY(vertex)))
    }
  })
  return { positions, uvs }
}

/** The triangles that lie in the window of a face. */
export function faceTriangles(group: THREE.Group, face: FaceWindow): FaceTriangle[] {
  const other = face.axis === 'x' ? 'y' : 'x'
  return trianglesOf(group).flatMap(({ material, corners }) => {
    const places = corners.map((corner) => ({ plan: worldToPlan(corner), up: corner.y }))
    if (!corners.every((corner) => liesOn(corner, face))) return []
    const onFace = places.map(({ plan, up }) => ({ along: plan[other], up }))
    return [{ material, corners: onFace }]
  })
}

function areaMm2({ corners }: FaceTriangle): number {
  const [a, b, c] = corners as [FaceCorner, FaceCorner, FaceCorner]
  const cross = (b.along - a.along) * (c.up - a.up) - (b.up - a.up) * (c.along - a.along)
  return Math.abs(cross) / 2
}

const MM2_PER_CM2 = 100

/** What one material covers of a face: its area, and the lowest and highest point it reaches. */
export interface Covered {
  areaCm2: number
  bottom: number
  top: number
}

export function covered(triangles: readonly FaceTriangle[]): Covered {
  const ups = triangles.flatMap(({ corners }) => corners.map(({ up }) => up))
  const area = triangles.reduce((sum, triangle) => sum + areaMm2(triangle), 0)
  return {
    areaCm2: Math.round(area / MM2_PER_CM2),
    bottom: Math.round(Math.min(...ups)),
    top: Math.round(Math.max(...ups)),
  }
}

/** What each material covers in the window of a face. */
export function drawnOn(group: THREE.Group, face: FaceWindow): Record<string, Covered> {
  const triangles = faceTriangles(group, face)
  const materials = [...new Set(triangles.map(({ material }) => material))]
  return Object.fromEntries(
    materials.map((material) => [
      material,
      covered(triangles.filter((each) => each.material === material)),
    ]),
  )
}

/** The walls are 150 mm thick, so a face of a room lies 75 mm inside the center line of its wall. */
export const SOUTH_OF_LEFT_ROOM: FaceWindow = { axis: 'y', at: 75, from: 75, to: 3925 }
export const SOUTH_OF_RIGHT_ROOM: FaceWindow = { axis: 'y', at: 75, from: 4075, to: 7925 }
export const WEST_OF_LEFT_ROOM: FaceWindow = { axis: 'x', at: 75, from: 75, to: 5925 }
/** The right side of the partition, which runs from south to north. */
export const PARTITION_OF_RIGHT_ROOM: FaceWindow = { axis: 'x', at: 4075, from: 75, to: 5925 }
