import * as THREE from 'three'
import { deriveSceneGraph } from '../../core'
import type { Chimney, Point, RoomSceneNode } from '../../core'
import {
  GROUND,
  floorWithWalls,
  projectOf,
  rectangleWalls,
  roomAt,
  withRoomCeiling,
  type Size,
} from '../../core/scene/room-cut-test-support'
import { NeutralMaterialProvider } from '../materials/neutral-material-provider'
import { materialGroups, readNormals, readPositions } from '../testing'
import { buildRoomShell } from './room-builder'

const VERTICES_PER_TRIANGLE = 3
const PROBE: Point = { x: 500, y: 500 }

/** A triangle of a slab cap, in plan coordinates (world z is plan y negated). */
export type PlanTriangle = readonly [Point, Point, Point]

/** The room of a ground floor whose outer walls close a rectangle at the origin and holds (500, 500). */
export function roomWith(
  size: Size,
  stacks: readonly Chimney[],
  extraWalls: ReturnType<typeof rectangleWalls> = [],
): RoomSceneNode {
  const walls = [...rectangleWalls(GROUND, { x: 0, y: 0 }, size), ...extraWalls]
  const project = projectOf([floorWithWalls(GROUND, 0, walls)], stacks)
  return roomAt(deriveSceneGraph(project), GROUND, PROBE)
}

/** Like `roomWith`, with the ceiling of the room set to `ceilingHeight` by a room record. */
export function roomWithCeiling(
  size: Size,
  stacks: readonly Chimney[],
  ceilingHeight: number,
): RoomSceneNode {
  const walls = rectangleWalls(GROUND, { x: 0, y: 0 }, size)
  const bare = projectOf([floorWithWalls(GROUND, 0, walls)], stacks)
  return roomAt(deriveSceneGraph(withRoomCeiling(bare, GROUND, ceilingHeight)), GROUND, PROBE)
}

function meshesOf(group: THREE.Object3D): THREE.Mesh[] {
  const meshes: THREE.Mesh[] = []
  group.traverse((object) => {
    if (object instanceof THREE.Mesh) meshes.push(object)
  })
  return meshes
}

/** The material roles of a floor slab. The ceiling draws `base`, so it is none of these. */
const SLAB_ROLES = ['top', 'slabBase', 'exteriorFace']

/** The stretches of the mesh's vertices that the role draws. */
export function rangesDrawing(mesh: THREE.Mesh, role: string): { start: number; count: number }[] {
  const geometry = mesh.geometry as THREE.BufferGeometry
  if (!Array.isArray(mesh.material)) {
    const count = geometry.getAttribute('position').count
    return mesh.material.name === role ? [{ start: 0, count }] : []
  }
  const materials = mesh.material
  return materialGroups(geometry).filter(
    (section) => section.count > 0 && materials[section.materialIndex]?.name === role,
  )
}

export function meshesDrawing(root: THREE.Object3D, role: string): THREE.Mesh[] {
  return meshesOf(root).filter((mesh) => rangesDrawing(mesh, role).length > 0)
}

/** Every mesh of the slab: the finished floor, the base cap, and the sides, with or without a surface. */
export function slabMeshesOf(root: THREE.Object3D): THREE.Mesh[] {
  return meshesOf(root).filter((mesh) =>
    SLAB_ROLES.some((role) => rangesDrawing(mesh, role).length > 0),
  )
}

/** The meshes that carry the floor surface: the slab without the band over a floor below. */
export function floorMeshesOf(group: THREE.Object3D): THREE.Mesh[] {
  return meshesOf(group).filter((mesh) => mesh.userData.surface?.kind === 'room-floor')
}

interface DrawnSection {
  role: string | undefined
  count: number
  positions: ReturnType<typeof readPositions>
  normals: ReturnType<typeof readNormals>
}

/** The material groups of one mesh, with the role that draws each and its vertices. */
export function sectionsOf(mesh: THREE.Mesh): DrawnSection[] {
  const geometry = mesh.geometry as THREE.BufferGeometry
  const materials = [mesh.material].flat()
  const positions = readPositions(geometry)
  const normals = readNormals(geometry)
  return materialGroups(geometry).map(({ materialIndex, start, count }) => ({
    role: materials[materialIndex]?.name,
    count,
    positions: positions.slice(start, start + count),
    normals: normals.slice(start, start + count),
  }))
}

function triangulate(points: readonly Point[]): PlanTriangle[] {
  return Array.from({ length: Math.floor(points.length / VERTICES_PER_TRIANGLE) }, (_, index) => {
    const base = index * VERTICES_PER_TRIANGLE
    return [points[base]!, points[base + 1]!, points[base + 2]!] as const
  })
}

function slabCapVertices(room: RoomSceneNode, role: string): THREE.Vector3[] {
  const group = buildRoomShell(room, new NeutralMaterialProvider())
  return floorMeshesOf(group).flatMap((mesh) => {
    const materials = Array.isArray(mesh.material) ? mesh.material : [mesh.material]
    const geometry = mesh.geometry as THREE.BufferGeometry
    const positions = readPositions(geometry)
    return materialGroups(geometry)
      .filter((section) => materials[section.materialIndex]?.name === role)
      .flatMap((section) =>
        positions
          .slice(section.start, section.start + section.count)
          .map((vertex) => new THREE.Vector3(vertex.x, vertex.y, vertex.z)),
      )
  })
}

function toPlan(vertices: readonly THREE.Vector3[]): Point[] {
  return vertices.map((vertex) => ({ x: vertex.x, y: 0 - vertex.z }))
}

/** The slab's top cap, as plan triangles; empty when the room has no slab geometry. */
export function slabTopTriangles(room: RoomSceneNode): PlanTriangle[] {
  return triangulate(toPlan(slabCapVertices(room, 'top')))
}

/** The slab's base cap, as plan triangles; empty when the room has no slab geometry. */
export function slabBaseTriangles(room: RoomSceneNode): PlanTriangle[] {
  return triangulate(toPlan(slabCapVertices(room, 'slabBase')))
}

/** Whether every triangle of the slab's base cap faces down (its normal has a negative y). */
export function slabBaseFacesDown(room: RoomSceneNode): boolean {
  const vertices = slabCapVertices(room, 'slabBase')
  return Array.from({ length: Math.floor(vertices.length / VERTICES_PER_TRIANGLE) }, (_, index) => {
    const [a, b, c] = vertices.slice(index * VERTICES_PER_TRIANGLE)
    return (
      new THREE.Vector3().subVectors(b!, a!).cross(new THREE.Vector3().subVectors(c!, a!)).y < 0
    )
  }).every(Boolean)
}

/** The ceiling's triangles, as plan triangles; empty when the room has no ceiling geometry. */
export function ceilingTriangles(room: RoomSceneNode): PlanTriangle[] {
  const group = buildRoomShell(room, new NeutralMaterialProvider())
  return meshesOf(group)
    .filter((mesh) => mesh.userData.surface?.kind === 'room-ceiling')
    .flatMap((mesh) =>
      triangulate(
        toPlan(
          readPositions(mesh.geometry as THREE.BufferGeometry).map(
            (v) => new THREE.Vector3(v.x, v.y, v.z),
          ),
        ),
      ),
    )
}

/** The number of vertices in every slab mesh of the room: zero when it has no slab geometry. */
export function slabVertexCount(room: RoomSceneNode): number {
  const group = buildRoomShell(room, new NeutralMaterialProvider())
  return slabMeshesOf(group).reduce(
    (total, mesh) => total + mesh.geometry.getAttribute('position').count,
    0,
  )
}

export function trianglesArea(triangles: readonly PlanTriangle[]): number {
  return triangles.reduce((total, [a, b, c]) => {
    return total + Math.abs((b.x - a.x) * (c.y - a.y) - (c.x - a.x) * (b.y - a.y)) / 2
  }, 0)
}

function sideOf(point: Point, from: Point, to: Point): number {
  return (to.x - from.x) * (point.y - from.y) - (to.y - from.y) * (point.x - from.x)
}

function inTriangle(point: Point, [a, b, c]: PlanTriangle): boolean {
  const sides = [sideOf(point, a, b), sideOf(point, b, c), sideOf(point, c, a)]
  return sides.every((side) => side >= 0) || sides.every((side) => side <= 0)
}

/** Whether any triangle of the cap contains the point. */
export function isCapped(triangles: readonly PlanTriangle[], point: Point): boolean {
  return triangles.some((triangle) => inTriangle(point, triangle))
}
