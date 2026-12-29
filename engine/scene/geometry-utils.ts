import * as THREE from 'three'

import {
  canonicalOuterLoop,
  planToWorld,
  type Point,
  type RoofPoint,
  type SurfaceRef,
} from '../../core'
import type { SurfaceRole } from '../materials/material-provider'

/** Three position components (x, y, z) per vertex of a non-indexed geometry. */
export const COMPONENTS_PER_VERTEX = 3

/**
 * How far a face is pulled off the plane it would otherwise share, in millimeters. Two adjacent
 * rooms both reach a shared wall centerline after ADR-0129, so their slab side faces there are
 * back to back with opposite normals and coplanar; the depth-bias ladder cannot break that tie,
 * because both faces draw the same `exteriorFace` role and so carry the same offset. Pulling
 * every side face this far toward its own interior separates the two so neither wins by a coin
 * flip. The base of a floor slab and the bottom face of a chimney segment lie this far above their
 * foot for the same reason: the ceiling of the room below can lie in that plane, and the ceiling
 * must win there. The distance is far above the float32 geometric resolution at the maximum plan
 * extent and far below both the wall junction tolerance and any visible threshold, so it removes
 * the coincidence without reading as a gap (ADR-0150).
 */
export const SLAB_SIDE_FACE_INSET_MM = 0.1

/** The positions with `origin` taken off each vertex, so the mesh keeps its precision near zero. */
export function relativeTo(positions: number[], origin: THREE.Vector3): number[] {
  const components = [origin.x, origin.y, origin.z]
  return positions.map((value, index) => value - components[index % COMPONENTS_PER_VERTEX]!)
}

/** A triangle as three vertex indices into a point list. */
export type Triangle = [number, number, number]

/** Reverses each triangle's vertex order, flipping the face direction. */
export function reverseTriangleWinding(triangles: Triangle[]): Triangle[] {
  return triangles.map((triangle) => [...triangle].reverse() as Triangle)
}

/** The vertices in reverse order, which reverses every triangle and so flips the side it faces. */
export function reversedVertexOrder(positions: number[]): number[] {
  const reversed: number[] = []
  for (
    let start = positions.length - COMPONENTS_PER_VERTEX;
    start >= 0;
    start -= COMPONENTS_PER_VERTEX
  ) {
    reversed.push(...positions.slice(start, start + COMPONENTS_PER_VERTEX))
  }
  return reversed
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

/** A plan point at a height, as the corner of a face. */
export interface FaceCorner {
  plan: Point
  height: number
}

/** Two triangles from four corners ordered around a face; the order sets the facing. */
export function quadPositions(corners: [FaceCorner, FaceCorner, FaceCorner, FaceCorner]): number[] {
  const world = corners.map(({ plan, height }) => {
    const point = planToWorld(plan, height)
    return new THREE.Vector3(point.x, point.y, point.z)
  })
  return thicknessSpanningQuad([world[0]!, world[1]!, world[2]!, world[3]!])
}

/** Two triangles from four roof points ordered around a face; the order sets the facing. */
export function roofQuadPositions(
  corners: readonly [RoofPoint, RoofPoint, RoofPoint, RoofPoint],
): number[] {
  const [first, second, third, fourth] = corners
  const faceCorner = (point: RoofPoint): FaceCorner => ({ plan: point, height: point.height })
  return quadPositions([
    faceCorner(first),
    faceCorner(second),
    faceCorner(third),
    faceCorner(fourth),
  ])
}

/** An upright quad: the plan segment `from` to `to` it stands on, between `bottom` and `top`. */
export interface UprightQuad {
  from: Point
  to: Point
  bottom: number
  top: number
}

/**
 * The upright quad's two triangles, from the corners from-bottom, to-bottom, to-top, from-top,
 * so it faces the right-hand side of `from` to `to`.
 */
export function uprightQuadPositions({ from, to, bottom, top }: UprightQuad): number[] {
  return quadPositions([
    { plan: from, height: bottom },
    { plan: to, height: bottom },
    { plan: to, height: top },
    { plan: from, height: top },
  ])
}

/** A convex piece as a triangle fan from its first corner: `corners - 2` triangles. */
export function fanPositions(piece: readonly RoofPoint[]): number[] {
  const world = canonicalOuterLoop([...piece]).map((corner) => planToWorld(corner, corner.height))
  const positions: number[] = []
  for (let index = 1; index + 1 < world.length; index += 1) {
    for (const corner of [world[0]!, world[index]!, world[index + 1]!]) {
      positions.push(corner.x, corner.y, corner.z)
    }
  }
  return positions
}

/** One contiguous geometry section: the surface role it draws, its world positions,
 *  and an optional paint surface ref (set for the two long faces). */
export interface GeometrySection {
  role: SurfaceRole
  positions: number[]
  ref?: SurfaceRef
  /** The surface a pick on this section resolves to, when it differs from the drawn `ref`. */
  pickRef?: SurfaceRef
  /** The side of the wall the section lies on, when neither `pickRef` nor `ref` names it. */
  face?: Extract<SurfaceRef, { kind: 'wall-face' }>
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
