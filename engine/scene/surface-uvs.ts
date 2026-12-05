import { planSurfaceUv, wallFaceUv, worldToPlan, type Point, type SurfaceRef } from '../../core'
import type { MaterialProvider, SurfaceImagePlacement } from '../materials/material-provider'

import { COMPONENTS_PER_VERTEX, type WallSection } from './geometry-utils'

type WallSide = Extract<SurfaceRef, { kind: 'wall-face' }>['side']

/** The plan outward normal of each long face of a wall, by paint side. */
export type FaceNormals = Record<WallSide, Point>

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
  const uvs: number[] = []
  for (let index = 0; index < positions.length; index += COMPONENTS_PER_VERTEX) {
    const world = { x: positions[index]!, y: positions[index + 1]!, z: positions[index + 2]! }
    const plan = worldToPlan(world)
    const height = world.y + placement.floorElevation
    const { u, v } = wallFaceUv({ plan, height }, outwardNormal, placement)
    uvs.push(u, v)
  }
  return uvs
}

/** Two texture-coordinate numbers per vertex for a floor or ceiling, from its world positions. */
export function planSurfaceUvs(
  positions: readonly number[],
  facing: 'up' | 'down',
  placement: SurfaceImagePlacement,
): number[] {
  const uvs: number[] = []
  for (let index = 0; index < positions.length; index += COMPONENTS_PER_VERTEX) {
    const plan = worldToPlan({
      x: positions[index]!,
      y: positions[index + 1]!,
      z: positions[index + 2]!,
    })
    const { u, v } = planSurfaceUv(plan, facing, placement)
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
  outwardNormalBySide: FaceNormals,
  materials: MaterialProvider,
): WallSection[] {
  return sections.map((section) => {
    const ref = section.ref
    if (ref?.kind !== 'wall-face') return section
    const placement = materials.placement?.(section.role, ref)
    if (placement === undefined) return section
    return {
      ...section,
      uvs: wallFaceUvs(section.positions, outwardNormalBySide[ref.side], placement),
    }
  })
}

/** The outward normals of the two faces of a wall: `leftFaceNormal` for the left face, its opposite for the right. */
export function opposingFaceNormals(leftFaceNormal: Point): FaceNormals {
  return { left: leftFaceNormal, right: { x: -leftFaceNormal.x, y: -leftFaceNormal.y } }
}
