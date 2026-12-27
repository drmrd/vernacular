import * as THREE from 'three'
import { expect } from 'vitest'

import {
  createFloor,
  flightBlocks,
  pointInPolygon,
  porchSceneNode,
  type Point,
  type PorchSceneNode,
} from '../../core'
import type { Porch } from '../../core/model/porch'
import { SAMPLE_PORCH_CONTEXT, samplePorch } from '../../core/porch/porch-samples-test-support'
import type { SurfaceImagePlacement } from '../materials/material-provider'

import { wallFaceUvs } from './surface-uvs'
import { meshesOf } from './wall-test-support'

const FLOOR_ID = 'floor-1'
const TRIANGLE_CORNERS = 3
const UPRIGHT_TOLERANCE = 0.01

/** Positions are single-precision floats, which hold about 0.001 mm at 6 m. */
export const PORCH_PRECISION = 2

/** What lies under and around the host floor, where it differs from the sample's. */
export interface PorchSite {
  gradeElevation?: number
  overStory?: boolean
}

/** The scene node of any porch on a floor at `floorElevation`; a new object on every call. */
export function porchNodeOf(
  porch: Porch,
  floorElevation: number = SAMPLE_PORCH_CONTEXT.floor.elevation,
  site: PorchSite = {},
): PorchSceneNode {
  const floor = createFloor('Ground', {
    id: FLOOR_ID,
    elevation: floorElevation,
    defaultCeilingHeight: SAMPLE_PORCH_CONTEXT.floor.defaultCeilingHeight,
  })
  return porchSceneNode(porch, {
    floor,
    gradeElevation: SAMPLE_PORCH_CONTEXT.gradeElevation,
    ...site,
  })
}

/** The scene node of `samplePorch()` on a floor at `floorElevation`; a new object on every call. */
export function samplePorchNode(
  overrides: Partial<Porch> = {},
  floorElevation: number = SAMPLE_PORCH_CONTEXT.floor.elevation,
): PorchSceneNode {
  return porchNodeOf(samplePorch(overrides), floorElevation)
}

/** Each triangle of a mesh as the indices of its three vertices, in the order the winding gives. */
export const triangleIndicesOf = (mesh: THREE.Mesh): number[][] => {
  const attribute = mesh.geometry.getAttribute('position')
  const index = mesh.geometry.getIndex()
  const count = index === null ? attribute.count : index.count
  const vertexAt = (position: number): number => (index === null ? position : index.getX(position))
  return Array.from({ length: count / TRIANGLE_CORNERS }, (_, triangle) =>
    [0, 1, 2].map((offset) => vertexAt(triangle * TRIANGLE_CORNERS + offset)),
  )
}

const vertexOf = (mesh: THREE.Mesh, vertex: number): THREE.Vector3 =>
  new THREE.Vector3().fromBufferAttribute(mesh.geometry.getAttribute('position'), vertex)

/** The unit normal of each triangle, as the winding gives it. */
export const triangleNormals = (mesh: THREE.Mesh): THREE.Vector3[] =>
  triangleIndicesOf(mesh).map(([a, b, c]) => {
    const origin = vertexOf(mesh, a!)
    return vertexOf(mesh, b!).sub(origin).cross(vertexOf(mesh, c!).sub(origin)).normalize()
  })

/** The center of each triangle in the floor group's space. */
export const triangleCenters = (mesh: THREE.Mesh): THREE.Vector3[] =>
  triangleIndicesOf(mesh).map((corners) =>
    corners
      .reduce((sum, vertex) => sum.add(vertexOf(mesh, vertex)), new THREE.Vector3())
      .divideScalar(TRIANGLE_CORNERS),
  )

/** The position of one vertex of a mesh, in the floor group's space. */
export const positionOfVertex = vertexOf

/** A vertex as plan x, plan y, and height; plan y runs along negative world z. */
export interface PlanVertex {
  x: number
  y: number
  height: number
}

export const planVerticesOf = (mesh: THREE.Mesh): PlanVertex[] => {
  mesh.updateWorldMatrix(true, false)
  const attribute = mesh.geometry.getAttribute('position')
  return Array.from({ length: attribute.count }, (_, vertex) => {
    const world = new THREE.Vector3().fromBufferAttribute(attribute, vertex)
    world.applyMatrix4(mesh.matrixWorld)
    return { x: world.x, y: 0 - world.z, height: world.y }
  })
}

export const heightRangeOf = (mesh: THREE.Mesh): [number, number] => {
  const heights = planVerticesOf(mesh).map(({ height }) => height)
  return [Math.min(...heights), Math.max(...heights)]
}

const distanceBetween = (a: PlanVertex, b: PlanVertex): number =>
  Math.hypot(a.x - b.x, a.y - b.y, a.height - b.height)

const nearestDistance = (vertex: PlanVertex, among: PlanVertex[]): number =>
  Math.min(...among.map((other) => distanceBetween(vertex, other)))

/** The corners of the upright blocks of a flight, at the bottom and the top of each. */
export const blockCorners = (flight: PorchSceneNode['flights'][number]): PlanVertex[] =>
  flightBlocks(flight).flatMap(({ footprint, bottom, top }) =>
    [bottom, top].flatMap((height) => footprint.map(({ x, y }) => ({ x, y, height }))),
  )

/** Every vertex sits on a corner and every corner has a vertex: the mesh is the boxes of those corners. */
export const expectMeshOnCorners = (mesh: THREE.Mesh, corners: PlanVertex[]): void => {
  const vertices = planVerticesOf(mesh)
  for (const vertex of vertices) {
    expect(nearestDistance(vertex, corners)).toBeCloseTo(0, PORCH_PRECISION)
  }
  for (const corner of corners) {
    expect(nearestDistance(corner, vertices)).toBeCloseTo(0, PORCH_PRECISION)
  }
}

/** The texture coordinates of a mesh, two numbers for each vertex. */
export const uvsOf = (mesh: THREE.Mesh): ArrayLike<number> => mesh.geometry.getAttribute('uv').array

/** The vertex positions of a mesh, three numbers for each vertex. */
export const positionsOf = (mesh: THREE.Mesh): number[] =>
  Array.from(mesh.geometry.getAttribute('position').array)

/** The plan direction a vertical face with this world normal looks toward. */
export const planFacing = (normal: THREE.Vector3): Point => ({ x: normal.x, y: 0 - normal.z })

/**
 * The area of the upright triangles that reach above `height`, summed by the plan y they face. On
 * the south edge of the sample porch a climber looks toward the porch from a smaller y.
 */
export const areaByFacingAbove = (mesh: THREE.Mesh, height: number) => {
  const normals = triangleNormals(mesh)
  const areas = { towardClimber: 0, towardPorch: 0 }
  triangleIndicesOf(mesh).forEach((corners, triangle) => {
    const points = corners.map((vertex) => vertexOf(mesh, vertex))
    if (points.every(({ y }) => y <= height + UPRIGHT_TOLERANCE)) return
    const facing = planFacing(normals[triangle]!)
    expect(facing.x).toBeCloseTo(0, PORCH_PRECISION)
    expect(Math.abs(facing.y)).toBeCloseTo(1, PORCH_PRECISION)
    const side = facing.y < 0 ? 'towardClimber' : 'towardPorch'
    areas[side] += new THREE.Triangle(...points).getArea()
  })
  return areas
}

/** The texture coordinates of one vertex of a mesh. */
export const uvOfVertex = (mesh: THREE.Mesh, vertex: number): [number, number] => {
  const uvs = uvsOf(mesh)
  return [uvs[vertex * 2]!, uvs[vertex * 2 + 1]!]
}

/** Every vertex of an upright triangle carries the texture coordinates of a wall face; returns how many it checked. */
export const expectWallFaceUvs = (
  mesh: THREE.Mesh,
  tile: SurfaceImagePlacement,
  precision: number,
): number => {
  const normals = triangleNormals(mesh)
  let checked = 0
  triangleIndicesOf(mesh).forEach((corners, triangle) => {
    if (Math.abs(normals[triangle]!.y) > UPRIGHT_TOLERANCE) return
    for (const vertex of corners) {
      const { x, y, z } = vertexOf(mesh, vertex)
      const [u, v] = wallFaceUvs([x, y, z], planFacing(normals[triangle]!), tile)
      const [actualU, actualV] = uvOfVertex(mesh, vertex)
      expect(actualU).toBeCloseTo(u!, precision)
      expect(actualV).toBeCloseTo(v!, precision)
      checked += 1
    }
  })
  return checked
}

/** The meshes of `group` drawn with the material named `name`. */
export const meshesDrawnWith = (group: THREE.Group, name: string): THREE.Mesh[] =>
  meshesOf(group).filter((mesh) => (mesh.material as THREE.Material).name === name)

/** One triangle of a mesh with its corners as plan x, plan y, and height, and its unit normal. */
export interface PlanTriangle {
  corners: [PlanVertex, PlanVertex, PlanVertex]
  normal: THREE.Vector3
}

export const planTrianglesOf = (mesh: THREE.Mesh): PlanTriangle[] => {
  const vertices = planVerticesOf(mesh)
  const normals = triangleNormals(mesh)
  return triangleIndicesOf(mesh).map(([a, b, c], triangle) => ({
    corners: [vertices[a!]!, vertices[b!]!, vertices[c!]!],
    normal: normals[triangle]!,
  }))
}

/** The area of a triangle seen from above, in square millimeters. */
export const planAreaOfTriangle = ({ corners: [a, b, c] }: PlanTriangle): number =>
  Math.abs((b.x - a.x) * (c.y - a.y) - (c.x - a.x) * (b.y - a.y)) / 2

/** The plan point at the middle of a triangle's corners. */
export const planCenterOfTriangle = ({ corners }: PlanTriangle): Point => ({
  x: corners.reduce((sum, corner) => sum + corner.x, 0) / corners.length,
  y: corners.reduce((sum, corner) => sum + corner.y, 0) / corners.length,
})

const RELATIVE_AREA_TOLERANCE = 1e-4

/** The area, in square millimeters, and the direction of the normals of a face over an outline. */
export interface ExpectedFace {
  areaMm2: number
  /** 1 when every normal points up, -1 when every normal points down. */
  facing: 1 | -1
}

/** The triangles tile the outline: their areas add up, each center lies inside, every normal faces. */
export const expectFaceCoversOutline = (
  triangles: PlanTriangle[],
  outline: Point[],
  { areaMm2, facing }: ExpectedFace,
): void => {
  const total = triangles.reduce((sum, triangle) => sum + planAreaOfTriangle(triangle), 0)
  expect(Math.abs(total - areaMm2) / areaMm2).toBeLessThan(RELATIVE_AREA_TOLERANCE)
  for (const triangle of triangles) {
    expect(pointInPolygon(planCenterOfTriangle(triangle), outline)).toBe(true)
    expect(triangle.normal.y * facing).toBeCloseTo(1, PORCH_PRECISION)
  }
}
