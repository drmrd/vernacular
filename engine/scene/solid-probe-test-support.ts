import * as THREE from 'three'

import type { Point } from '../../core'

import { worldAt, type WorldTriangle, worldTriangles } from './wall-winding-test-support'

const UP = new THREE.Vector3(0, 1, 0)
const TETRAHEDRON_SHARE = 6

/** Plus one where the ray leaves a solid through the triangle, and minus one where it enters. */
function crossing(ray: THREE.Ray, { corners, winding }: WorldTriangle): number {
  const [a, b, c] = corners as [THREE.Vector3, THREE.Vector3, THREE.Vector3]
  const hit = ray.intersectTriangle(a, b, c, false, new THREE.Vector3())
  return hit === null ? 0 : Math.sign(winding.y)
}

/**
 * Whether a plan point at a height lies inside the meshes, by the faces above it. It needs their
 * level faces to be complete and no more, since a wall with an opening draws no end at a junction.
 * The point must not lie on a face, or under an edge between two faces.
 */
export function isSolidAt(meshes: readonly THREE.Mesh[], plan: Point, height: number): boolean {
  const ray = new THREE.Ray(worldAt(plan, height), UP)
  const crossings = meshes
    .flatMap((mesh) => worldTriangles(mesh))
    .reduce((sum, triangle) => sum + crossing(ray, triangle), 0)
  return crossings > 0
}

/** The volume of a closed mesh whose faces wind outward, in cubic millimeters. */
export function volumeOf(mesh: THREE.Mesh): number {
  return worldTriangles(mesh).reduce((sum, { corners }) => {
    const [a, b, c] = corners as [THREE.Vector3, THREE.Vector3, THREE.Vector3]
    return sum + a.dot(b.clone().cross(c)) / TETRAHEDRON_SHARE
  }, 0)
}
