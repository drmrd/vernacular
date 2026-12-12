import * as THREE from 'three'

import type { SurfaceRef } from '../../core'
import type { SurfaceRole } from '../materials/material-provider'

/** Three position components (x, y, z) per vertex of a non-indexed geometry. */
export const COMPONENTS_PER_VERTEX = 3

/** A triangle as three vertex indices into a point list. */
export type Triangle = [number, number, number]

/** Reverses each triangle's vertex order, flipping the face direction. */
export function reverseTriangleWinding(triangles: Triangle[]): Triangle[] {
  return triangles.map((triangle) => [...triangle].reverse() as Triangle)
}

/** A quad's four world corners, ordered around its perimeter. */
export type QuadCorners = [THREE.Vector3, THREE.Vector3, THREE.Vector3, THREE.Vector3]

/**
 * The two-triangle quad as a flat position array, from four world corners ordered
 * around the perimeter: triangles `a-b-c` and `a-c-d`, sharing the `a-c` diagonal.
 * The corner order the caller passes sets the winding (and so the face normal).
 */
export function thicknessSpanningQuad(corners: QuadCorners): number[] {
  const [a, b, c, d] = corners
  return [a.x, a.y, a.z, b.x, b.y, b.z, c.x, c.y, c.z, a.x, a.y, a.z, c.x, c.y, c.z, d.x, d.y, d.z]
}

/** One contiguous geometry section: the surface role it draws, its world positions,
 *  and an optional paint surface ref (set for the two long faces). */
export interface GeometrySection {
  role: SurfaceRole
  positions: number[]
  ref?: SurfaceRef
  /** Texture coordinates, two numbers (u, v) per vertex; absent when the section draws no image. */
  uvs?: number[]
}

/** Two texture-coordinate numbers (u, v) per vertex. */
export const COMPONENTS_PER_UV = 2

/** The section's texture coordinates, or zeros for a section that draws no image. */
function sectionUvs(section: GeometrySection): number[] {
  const vertexCount = section.positions.length / COMPONENTS_PER_VERTEX
  return section.uvs ?? new Array<number>(vertexCount * COMPONENTS_PER_UV).fill(0)
}

/**
 * A non-indexed buffer geometry with one material group per section. Writes a `uv`
 * attribute, zero on sections without `uvs`, only when some section has `uvs`.
 */
export function geometryFromSections(sections: GeometrySection[]): THREE.BufferGeometry {
  const geometry = new THREE.BufferGeometry()
  const positions = sections.flatMap((section) => section.positions)
  geometry.setAttribute(
    'position',
    new THREE.Float32BufferAttribute(positions, COMPONENTS_PER_VERTEX),
  )
  if (sections.some((section) => section.uvs !== undefined)) {
    const uvs = sections.flatMap(sectionUvs)
    geometry.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, COMPONENTS_PER_UV))
  }
  let runningStart = 0
  sections.forEach((section, materialIndex) => {
    const vertexCount = section.positions.length / COMPONENTS_PER_VERTEX
    geometry.addGroup(runningStart, vertexCount, materialIndex)
    runningStart += vertexCount
  })
  geometry.computeVertexNormals()
  return geometry
}
