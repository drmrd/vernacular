import {
  frameSurfaceUv,
  planSurfaceUv,
  wallFaceUv,
  worldToPlan,
  type Point,
  type SurfaceFrame,
  type SurfaceRef,
  type SurfaceTiling,
  type Uv,
  type Vector3,
} from '../../core'
import type { MaterialProvider, SurfaceImagePlacement } from '../materials/material-provider'

import { COMPONENTS_PER_UV, COMPONENTS_PER_VERTEX, type GeometrySection } from './geometry-utils'

type WallSide = Extract<SurfaceRef, { kind: 'wall-face' }>['side']

/** The plan outward normal of each long face of a wall, by paint side. */
export type FaceNormals = Record<WallSide, Point>

/** Two texture-coordinate numbers per vertex, each mapped from the vertex's world position. */
function uvsPerVertex(positions: readonly number[], uvAt: (world: Vector3) => Uv): number[] {
  const uvs: number[] = []
  for (let index = 0; index < positions.length; index += COMPONENTS_PER_VERTEX) {
    const { u, v } = uvAt({
      x: positions[index]!,
      y: positions[index + 1]!,
      z: positions[index + 2]!,
    })
    uvs.push(u, v)
  }
  return uvs
}

/**
 * Two texture-coordinate numbers per vertex for a wall face, from its world positions
 * (the world height is the vertical position plus the floor elevation) and the plan
 * outward normal of the face.
 */
export function wallFaceUvs(
  positions: readonly number[],
  outwardNormal: Point,
  placement: SurfaceImagePlacement,
): number[] {
  return uvsPerVertex(positions, (world) =>
    wallFaceUv(
      { plan: worldToPlan(world), height: world.y + placement.floorElevation },
      outwardNormal,
      placement,
    ),
  )
}

/** Two texture-coordinate numbers per vertex for a floor or ceiling, from its world positions. */
export function planSurfaceUvs(
  positions: readonly number[],
  facing: 'up' | 'down',
  placement: SurfaceImagePlacement,
): number[] {
  return uvsPerVertex(positions, (world) => planSurfaceUv(worldToPlan(world), facing, placement))
}

/** The section with texture coordinates on a floor or ceiling, when the provider lays an image on it. */
export function withPlanUvs(
  section: GeometrySection,
  facing: 'up' | 'down',
  placement: SurfaceImagePlacement | undefined,
): GeometrySection {
  if (placement === undefined) return section
  return { ...section, uvs: planSurfaceUvs(section.positions, facing, placement) }
}

/** The section of one wall face with texture coordinates, when the provider lays an image on it. */
export function withWallFaceUv(
  section: GeometrySection,
  outwardNormal: Point,
  materials: MaterialProvider,
): GeometrySection {
  const placement = materials.placement?.(section.role, section.ref)
  if (placement === undefined) return section
  return { ...section, uvs: wallFaceUvs(section.positions, outwardNormal, placement) }
}

/**
 * The sections with texture coordinates on each wall face the provider lays an image on.
 * `outwardNormalBySide` gives the plan outward normal of the face named by each paint side.
 */
export function withWallFaceUvs(
  sections: GeometrySection[],
  outwardNormalBySide: FaceNormals,
  materials: MaterialProvider,
): GeometrySection[] {
  return sections.map((section) => {
    // A face can draw a region, the cladding of its story, or the finish of its room, whose ref
    // names no side.
    const face = section.face ?? section.pickRef ?? section.ref
    if (face?.kind !== 'wall-face') return section
    return withWallFaceUv(section, outwardNormalBySide[face.side], materials)
  })
}

/** The outward normals of the two faces of a wall: `leftFaceNormal` for the left face, its opposite for the right. */
export function opposingFaceNormals(leftFaceNormal: Point): FaceNormals {
  return { left: leftFaceNormal, right: { x: -leftFaceNormal.x, y: -leftFaceNormal.y } }
}

/** Two texture-coordinate numbers per vertex, from mesh-local positions in the floor group's space and a surface frame. */
export function frameSurfaceUvs(
  positions: ArrayLike<number>,
  frame: SurfaceFrame,
  tiling: SurfaceTiling,
): Float32Array {
  const uvs = new Float32Array((positions.length / COMPONENTS_PER_VERTEX) * COMPONENTS_PER_UV)
  for (let vertex = 0; vertex * COMPONENTS_PER_VERTEX < positions.length; vertex += 1) {
    const index = vertex * COMPONENTS_PER_VERTEX
    const plan = worldToPlan({ x: positions[index]!, y: 0, z: positions[index + 2]! })
    const { u, v } = frameSurfaceUv({ ...plan, height: positions[index + 1]! }, frame, tiling)
    uvs.set([u, v], vertex * COMPONENTS_PER_UV)
  }
  return uvs
}
