import { wallFaceUv, type Point } from '../../core'
import type { MaterialProvider, SurfaceImagePlacement } from '../materials/material-provider'

import { COMPONENTS_PER_VERTEX, type WallSection } from './geometry-utils'

/**
 * Two texture-coordinate numbers per vertex for a wall face, from its world positions
 * (plan x maps to world X, plan y to world -Z, and the world height is the vertical
 * position plus the floor elevation) and the plan outward normal of the face.
 */
export function wallFaceUvs(
  positions: readonly number[],
  outwardNormal: Point,
  placement: SurfaceImagePlacement,
): number[] {
  const uvs: number[] = []
  for (let index = 0; index < positions.length; index += COMPONENTS_PER_VERTEX) {
    const plan: Point = { x: positions[index]!, y: -positions[index + 2]! }
    const height = positions[index + 1]! + placement.floorElevation
    const { u, v } = wallFaceUv({ plan, height }, outwardNormal, placement)
    uvs.push(u, v)
  }
  return uvs
}

/**
 * The sections with texture coordinates on each wall face the provider lays an image on.
 * `outwardNormalBySide` gives the plan outward normal of the face named by each paint side.
 */
export function withWallFaceUvs(
  sections: WallSection[],
  outwardNormalBySide: Record<'left' | 'right', Point>,
  materials: MaterialProvider,
): WallSection[] {
  return sections.map((section) => {
    const ref = section.ref
    const placement = materials.placement?.(section.role, ref)
    if (ref?.kind !== 'wall-face' || placement === undefined) return section
    return {
      ...section,
      uvs: wallFaceUvs(section.positions, outwardNormalBySide[ref.side], placement),
    }
  })
}

/** The outward normals of the two faces of a wall: `leftNormal` for the left face, its opposite for the right. */
export function opposingFaces(leftNormal: Point): Record<'left' | 'right', Point> {
  return { left: leftNormal, right: { x: -leftNormal.x, y: -leftNormal.y } }
}
