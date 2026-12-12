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

import { fanPositions, quadPositions } from './geometry-utils'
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
  const from = corners[index]!
  const to = nextCorner(corners, index)
  return quadPositions([
    { plan: from, height: bottom },
    { plan: to, height: bottom },
    { plan: to, height: top },
    { plan: from, height: top },
  ])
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

function sidesMesh(block: Block, node: ChimneySceneNode, materials: MaterialProvider): THREE.Mesh {
  const sides = block.corners.map((_, index) => sidePositions(block, index))
  return singleSurfaceMesh(
    {
      role: MASONRY_ROLE,
      positions: sides.flat(),
      ref: node.surface,
      uvsFor: (placement) =>
        sides.flatMap((positions, index) =>
          Array.from(
            frameSurfaceUvs(positions, sideFrame(block.corners, index, placement), placement),
          ),
        ),
    },
    materials,
  )
}

function topMesh(block: Block, node: ChimneySceneNode, materials: MaterialProvider): THREE.Mesh {
  const positions = fanPositions(block.corners.map((corner) => ({ ...corner, height: block.top })))
  return singleSurfaceMesh(
    {
      role: MASONRY_ROLE,
      positions,
      ref: node.surface,
      uvsFor: (placement) => planSurfaceUvs(positions, 'up', placement),
    },
    materials,
  )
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
function capUndersideMesh(
  [shaft, cap]: [Block, Block],
  node: ChimneySceneNode,
  materials: MaterialProvider,
): THREE.Mesh {
  const height = cap.bottom
  const positions = shaft.corners.flatMap((corner, index) =>
    quadPositions([
      { plan: corner, height },
      { plan: nextCorner(shaft.corners, index), height },
      { plan: nextCorner(cap.corners, index), height },
      { plan: cap.corners[index]!, height },
    ]),
  )
  return singleSurfaceMesh(
    {
      role: MASONRY_ROLE,
      positions,
      ref: node.surface,
      uvsFor: (placement) => planSurfaceUvs(positions, 'down', placement),
    },
    materials,
  )
}

/** The shaft of the segment and, on the last segment, the wider cap above it. */
function blocksOf(node: ChimneySceneNode): Block[] {
  const { corners, bottom, top, cap } = node
  if (cap === undefined) return [{ corners, bottom, top }]
  const capBottom = top - cap.height
  return [
    { corners, bottom, top: capBottom },
    { corners: widened(corners, cap.overhang), bottom: capBottom, top },
  ]
}

/** The meshes of one segment of a stack, in its floor group's space; a pick selects the whole stack. */
export function buildChimneySegment(
  node: ChimneySceneNode,
  materials: MaterialProvider,
): THREE.Group {
  const group = new THREE.Group()
  group.userData.entityId = chimneySelectionId(node.chimneyId)
  if (node.top === node.bottom) return group
  const blocks = blocksOf(node)
  for (const block of blocks) {
    if (block.top > block.bottom) group.add(sidesMesh(block, node, materials))
  }
  if (blocks.length > 1) group.add(capUndersideMesh([blocks[0]!, blocks[1]!], node, materials))
  group.add(topMesh(blocks[blocks.length - 1]!, node, materials))
  return group
}
