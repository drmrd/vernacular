import * as THREE from 'three'
import { deriveSceneGraph } from '../../core'
import type { Chimney, Point, RoomSceneNode } from '../../core'
import {
  GROUND,
  floorWithWalls,
  projectOf,
  rectangleWalls,
  roomAt,
  type Size,
} from '../../core/scene/room-cut-test-support'
import { NeutralMaterialProvider } from '../materials/neutral-material-provider'
import { materialGroups, readPositions } from '../testing'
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

function meshesOf(group: THREE.Object3D): THREE.Mesh[] {
  const meshes: THREE.Mesh[] = []
  group.traverse((object) => {
    if (object instanceof THREE.Mesh) meshes.push(object)
  })
  return meshes
}

function triangulate(points: readonly Point[]): PlanTriangle[] {
  return Array.from({ length: Math.floor(points.length / VERTICES_PER_TRIANGLE) }, (_, index) => {
    const base = index * VERTICES_PER_TRIANGLE
    return [points[base]!, points[base + 1]!, points[base + 2]!] as const
  })
}

/** The slab's top cap, as plan triangles; empty when the room has no slab geometry. */
export function slabTopTriangles(room: RoomSceneNode): PlanTriangle[] {
  const group = buildRoomShell(room, new NeutralMaterialProvider())
  return meshesOf(group).flatMap((mesh) => {
    const materials = Array.isArray(mesh.material) ? mesh.material : [mesh.material]
    const geometry = mesh.geometry as THREE.BufferGeometry
    const positions = readPositions(geometry)
    return materialGroups(geometry)
      .filter((section) => materials[section.materialIndex]?.name === 'top')
      .flatMap((section) =>
        triangulate(
          positions
            .slice(section.start, section.start + section.count)
            .map((vertex) => ({ x: vertex.x, y: 0 - vertex.z })),
        ),
      )
  })
}

/** The number of vertices in every slab mesh of the room: zero when it has no slab geometry. */
export function slabVertexCount(room: RoomSceneNode): number {
  const group = buildRoomShell(room, new NeutralMaterialProvider())
  return meshesOf(group)
    .filter((mesh) => Array.isArray(mesh.material) && mesh.material.some((m) => m.name === 'top'))
    .reduce((total, mesh) => total + mesh.geometry.getAttribute('position').count, 0)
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
