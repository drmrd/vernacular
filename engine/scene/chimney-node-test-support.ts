import * as THREE from 'three'

import type { ChimneySceneNode, Point } from '../../core'

export const SAMPLE_CHIMNEY_ID = 'chimney-sample'
export const SAMPLE_BOTTOM = 0
export const SAMPLE_TOP = 3000

/** Counterclockwise corners of a 600 by 900 mm stack, in plan millimeters. */
export const SAMPLE_CORNERS: ChimneySceneNode['corners'] = [
  { x: 1000, y: 2000 },
  { x: 1600, y: 2000 },
  { x: 1600, y: 2900 },
  { x: 1000, y: 2900 },
]

/** A chimney segment from the floor level to 3 m with no cap; a new object on every call. */
export function sampleChimneyNode(overrides: Partial<ChimneySceneNode> = {}): ChimneySceneNode {
  return {
    id: `chimney:${SAMPLE_CHIMNEY_ID}:f1`,
    kind: 'chimney',
    element: { kind: 'chimney', id: SAMPLE_CHIMNEY_ID },
    chimneyId: SAMPLE_CHIMNEY_ID,
    floorId: 'f1',
    corners: SAMPLE_CORNERS.map((corner) => ({ ...corner })) as ChimneySceneNode['corners'],
    bottom: SAMPLE_BOTTOM,
    top: SAMPLE_TOP,
    surface: { kind: 'chimney', chimneyId: SAMPLE_CHIMNEY_ID },
    roofOver: false,
    ...overrides,
  }
}

/** Every mesh at any depth of the object. */
export function allMeshesOf(object: THREE.Object3D): THREE.Mesh[] {
  const meshes: THREE.Mesh[] = []
  object.traverse((child) => {
    if (child instanceof THREE.Mesh) meshes.push(child)
  })
  return meshes
}

const CORNERS_PER_TRIANGLE = 3

export interface DrawnVertex {
  /** World position, in the floor's space. */
  position: [number, number, number]
  uv: [number, number]
}

/** The three vertices of each triangle the mesh draws, with the uv each carries. */
export function trianglesOf(mesh: THREE.Mesh): DrawnVertex[][] {
  const positions = mesh.geometry.getAttribute('position')
  const uvs = mesh.geometry.getAttribute('uv')
  const index = mesh.geometry.getIndex()
  const count = index === null ? positions.count : index.count
  const vertexAt = (corner: number): DrawnVertex => {
    const vertex = index === null ? corner : index.getX(corner)
    return {
      position: [positions.getX(vertex), positions.getY(vertex), positions.getZ(vertex)],
      uv: [uvs.getX(vertex), uvs.getY(vertex)],
    }
  }
  return Array.from({ length: count / CORNERS_PER_TRIANGLE }, (_, triangle) =>
    Array.from({ length: CORNERS_PER_TRIANGLE }, (_, offset) =>
      vertexAt(triangle * CORNERS_PER_TRIANGLE + offset),
    ),
  )
}

/** The rounded height and the "plan x,plan y" of each distinct vertex at it, by rising height; plan y runs along negative world z. */
export function planCornersByHeight(meshes: THREE.Mesh[]): [number, string[]][] {
  const found = new Map<number, Set<string>>()
  for (const mesh of meshes) {
    const attribute = mesh.geometry.getAttribute('position')
    for (let vertex = 0; vertex < attribute.count; vertex += 1) {
      const height = Math.round(attribute.getY(vertex))
      const plan: Point = { x: attribute.getX(vertex), y: 0 - attribute.getZ(vertex) }
      const corners = found.get(height) ?? new Set<string>()
      corners.add(`${Math.round(plan.x)},${Math.round(plan.y)}`)
      found.set(height, corners)
    }
  }
  return [...found]
    .map(([height, corners]): [number, string[]] => [height, [...corners].sort()])
    .sort(([first], [second]) => first - second)
}

export type Vector = [number, number, number]

const between = (from: DrawnVertex, to: DrawnVertex): Vector => [
  to.position[0] - from.position[0],
  to.position[1] - from.position[1],
  to.position[2] - from.position[2],
]

/** The normal the winding gives the triangle (counterclockwise faces front), as long as twice its area. */
export function triangleNormal([first, second, third]: DrawnVertex[]): Vector {
  const [ux, uy, uz] = between(first!, second!)
  const [vx, vy, vz] = between(first!, third!)
  return [uy * vz - uz * vy, uz * vx - ux * vz, ux * vy - uy * vx]
}

export const triangleArea = (triangle: DrawnVertex[]): number =>
  Math.hypot(...triangleNormal(triangle)) / 2

/** The mean of the three vertex positions. */
export const triangleCenter = (triangle: DrawnVertex[]): Vector => {
  const mean = (axis: 0 | 1 | 2): number =>
    triangle.reduce((sum, vertex) => sum + vertex.position[axis], 0) / triangle.length
  return [mean(0), mean(1), mean(2)]
}
