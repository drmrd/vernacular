import * as THREE from 'three'

import { createFloor, porchSceneNode, type PorchSceneNode } from '../../core'
import type { Porch } from '../../core/model/porch'
import { SAMPLE_PORCH_CONTEXT, samplePorch } from '../../core/porch/porch-samples-test-support'

const FLOOR_ID = 'floor-1'
const TRIANGLE_CORNERS = 3

/** The scene node of `samplePorch()` on a floor at `floorElevation`; a new object on every call. */
export function samplePorchNode(
  overrides: Partial<Porch> = {},
  floorElevation: number = SAMPLE_PORCH_CONTEXT.floor.elevation,
): PorchSceneNode {
  const floor = createFloor('Ground', {
    id: FLOOR_ID,
    elevation: floorElevation,
    defaultCeilingHeight: SAMPLE_PORCH_CONTEXT.floor.defaultCeilingHeight,
  })
  return porchSceneNode(samplePorch(overrides), {
    floor,
    gradeElevation: SAMPLE_PORCH_CONTEXT.gradeElevation,
  })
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
