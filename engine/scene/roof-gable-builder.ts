import * as THREE from 'three'

import {
  surfaceDrawnAs,
  type GableWallNode,
  type GableWallPart,
  type GableWallSide,
  type Project,
  type RoofSceneNode,
} from '../../core'
import type { MaterialProvider } from '../materials/material-provider'

import {
  fanPositions,
  quadPositions,
  reversedVertexOrder,
  type GeometrySection,
} from './geometry-utils'
import { frameSurfaceUvs } from './surface-uvs'
import { buildSectionMesh } from './wall-surface-table'

/** The upright faces along the sides of one kind, each facing out of the part. */
function sidePositions({ corners, sides }: GableWallPart, kind: GableWallSide): number[] {
  return corners.flatMap((from, index) => {
    if (sides[index] !== kind) return []
    const to = corners[(index + 1) % corners.length]!
    return quadPositions([
      { plan: from.point, height: from.bottom },
      { plan: to.point, height: to.bottom },
      { plan: to.point, height: to.top },
      { plan: from.point, height: from.top },
    ])
  })
}

/** The polygon of the part at the tops or at the bottoms of its corners, facing up. */
function capPositions({ corners }: GableWallPart, level: 'top' | 'bottom'): number[] {
  return fanPositions(corners.map((corner) => ({ ...corner.point, height: corner[level] })))
}

/** A face section with the texture coordinates of the gable wall's frame, when the provider lays an image on it. */
function withFrameUvs(
  section: GeometrySection,
  wall: GableWallNode,
  materials: MaterialProvider,
): GeometrySection {
  const placement = materials.placement?.(section.role, section.ref)
  if (placement === undefined) return section
  return { ...section, uvs: Array.from(frameSurfaceUvs(section.positions, wall.frame, placement)) }
}

interface PartBuildContext {
  materials: MaterialProvider
  paint: Project['paint']
}

/**
 * The outside face, the inside face, the ends with the bottom, and the top, in material group
 * order. The top lies in the roof plane, so it takes the depth bias of its role.
 */
function partSections(
  wall: GableWallNode,
  part: GableWallPart,
  context: PartBuildContext,
): GeometrySection[] {
  const fallbacks = wall.outsideFallback === undefined ? [] : [wall.outsideFallback]
  const outsideFace: GeometrySection = {
    role: 'exteriorFace',
    positions: sidePositions(part, 'outside'),
    ref: surfaceDrawnAs(context.paint, [wall.outside, ...fallbacks]),
    pickRef: wall.outside,
  }
  const insideFace: GeometrySection = {
    role: 'interiorFace',
    positions: sidePositions(part, 'inside'),
    ref: wall.inside,
  }
  const underside = reversedVertexOrder(capPositions(part, 'bottom'))
  return [
    withFrameUvs(outsideFace, wall, context.materials),
    withFrameUvs(insideFace, wall, context.materials),
    { role: 'junction', positions: [...sidePositions(part, 'end'), ...underside] },
    { role: 'top', positions: capPositions(part, 'top') },
  ]
}

/** One closed mesh for each part of each gable-end wall, in the floor group's space. */
export function buildGableWalls(
  node: RoofSceneNode,
  materials: MaterialProvider,
  paint: Project['paint'],
): THREE.Group {
  const group = new THREE.Group()
  for (const wall of node.gableWalls) {
    for (const part of wall.parts) {
      group.add(buildSectionMesh(partSections(wall, part, { materials, paint }), materials))
    }
  }
  return group
}
