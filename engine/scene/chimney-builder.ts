import * as THREE from 'three'

import {
  chimneySelectionId,
  distance,
  shift,
  subtract,
  unit,
  type ChimneySceneNode,
  type Point,
  type SurfaceFrame,
} from '../../core'
import type { MaterialProvider, SurfaceImagePlacement } from '../materials/material-provider'

import {
  SLAB_SIDE_FACE_INSET_MM,
  fanPositions,
  quadPositions,
  reversedVertexOrder,
  uprightQuadPositions,
} from './geometry-utils'
import { singleSurfaceMesh } from './single-surface-mesh'
import { frameSurfaceUvs, planSurfaceUvs } from './surface-uvs'

const MASONRY_ROLE = 'masonry'

type Corners = ChimneySceneNode['corners']

/** A block of the stack: its plan corners, counterclockwise, from `bottom` to `top`. */
interface Block {
  corners: Corners
  bottom: number
  top: number
}

function nextCorner(corners: Corners, index: number): Point {
  return corners[(index + 1) % corners.length]!
}

function sidePositions({ corners, bottom, top }: Block, index: number): number[] {
  return uprightQuadPositions({
    from: corners[index]!,
    to: nextCorner(corners, index),
    bottom,
    top,
  })
}

/** The frame of one side: u counts around the stack from the first corner, v up from world height zero. */
function sideFrame(
  corners: Corners,
  index: number,
  placement: SurfaceImagePlacement,
): SurfaceFrame {
  let aroundBefore = 0
  for (let earlier = 0; earlier < index; earlier += 1) {
    aroundBefore += distance(corners[earlier]!, nextCorner(corners, earlier))
  }
  const along = unit(subtract(nextCorner(corners, index), corners[index]!))
  const origin = shift(corners[index]!, along, -aroundBefore)
  return {
    origin: { ...origin, height: -placement.floorElevation },
    uAxis: { ...along, height: 0 },
    vAxis: { x: 0, y: 0, height: 1 },
  }
}

type UvsFor = (placement: SurfaceImagePlacement) => number[]
type MasonryMesh = (positions: number[], uvsFor: UvsFor) => THREE.Mesh

/** Builds a mesh of the stack's single masonry surface from its positions and the UVs for a placement. */
function masonryMesh(node: ChimneySceneNode, materials: MaterialProvider): MasonryMesh {
  return (positions, uvsFor) =>
    singleSurfaceMesh({ role: MASONRY_ROLE, positions, ref: node.surface, uvsFor }, materials)
}

function sidesMesh(block: Block, meshOf: MasonryMesh): THREE.Mesh {
  const sides = block.corners.map((_, index) => sidePositions(block, index))
  return meshOf(sides.flat(), (placement) =>
    sides.flatMap((positions, index) =>
      Array.from(frameSurfaceUvs(positions, sideFrame(block.corners, index, placement), placement)),
    ),
  )
}

function topMesh(block: Block, meshOf: MasonryMesh): THREE.Mesh {
  const positions = fanPositions(block.corners.map((corner) => ({ ...corner, height: block.top })))
  return meshOf(positions, (placement) => planSurfaceUvs(positions, 'up', placement))
}

/**
 * The level face at the base of the block, facing down, so a view from below does not see into it,
 * even with the floors below hidden. It lies the slab inset above the base, so the ceiling of the
 * room below wins where it lies at the base (ADR-0150).
 */
function bottomMesh(block: Block, meshOf: MasonryMesh): THREE.Mesh {
  const facingUp = fanPositions(
    block.corners.map((corner) => ({ ...corner, height: block.bottom + SLAB_SIDE_FACE_INSET_MM })),
  )
  const positions = reversedVertexOrder(facingUp)
  return meshOf(positions, (placement) => planSurfaceUvs(positions, 'down', placement))
}

/** The corners moved out by `overhang` along both edges that meet at each corner. */
function widened(corners: Corners, overhang: number): Corners {
  return corners.map((corner, index) => {
    const previous = corners[(index + corners.length - 1) % corners.length]!
    const awayFromNext = unit(subtract(corner, nextCorner(corners, index)))
    const awayFromPrevious = unit(subtract(corner, previous))
    return shift(shift(corner, awayFromNext, overhang), awayFromPrevious, overhang)
  }) as Corners
}

/** The level ring under the cap's overhang, facing down, between the shaft and the cap corners. */
function capUndersideMesh(shaft: Block, cap: Block, meshOf: MasonryMesh): THREE.Mesh {
  const height = cap.bottom
  const positions = shaft.corners.flatMap((corner, index) =>
    quadPositions([
      { plan: corner, height },
      { plan: nextCorner(shaft.corners, index), height },
      { plan: nextCorner(cap.corners, index), height },
      { plan: cap.corners[index]!, height },
    ]),
  )
  return meshOf(positions, (placement) => planSurfaceUvs(positions, 'down', placement))
}

/** The shaft of the segment and, on the last segment, the wider cap above it. */
function blocksOf(node: ChimneySceneNode): { shaft: Block; cap?: Block } {
  const { corners, bottom, top, cap } = node
  if (cap === undefined) return { shaft: { corners, bottom, top } }
  const capBottom = top - cap.height
  return {
    shaft: { corners, bottom, top: capBottom },
    cap: { corners: widened(corners, cap.overhang), bottom: capBottom, top },
  }
}

/** The meshes of one segment of a stack, in its floor group's space; a pick selects the whole stack. */
export function buildChimneySegment(
  node: ChimneySceneNode,
  materials: MaterialProvider,
): THREE.Group {
  const group = new THREE.Group()
  group.userData.entityId = chimneySelectionId(node.chimneyId)
  if (node.top === node.bottom) return group
  const meshOf = masonryMesh(node, materials)
  const { shaft, cap } = blocksOf(node)
  for (const block of cap === undefined ? [shaft] : [shaft, cap]) {
    if (block.top > block.bottom) group.add(sidesMesh(block, meshOf))
  }
  if (cap !== undefined) group.add(capUndersideMesh(shaft, cap, meshOf))
  group.add(bottomMesh(shaft, meshOf))
  group.add(topMesh(cap ?? shaft, meshOf))
  return group
}
