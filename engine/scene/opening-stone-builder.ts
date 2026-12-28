import * as THREE from 'three'

import type { OpeningSceneNode, OpeningStone } from '../../core'
import type { MaterialProvider } from '../materials/material-provider'
import { limitEdgeOverlay } from './edge-overlay'
import {
  geometryFromSections,
  SLAB_SIDE_FACE_INSET_MM,
  type GeometrySection,
} from './geometry-utils'
import {
  openingBoxGeometry,
  openingBoxPositionsBelowTop,
  openingBoxTopPositions,
} from './opening-fill-builder'
import { loweredStoneLinePositions } from './opening-stone-lines'

/** `userData` key of a stone mesh; its value is 'sill' or 'lintel'. */
export const OPENING_STONE_PART_KEY = 'openingStonePart'

/**
 * A stone, whose top has a role of its own where a roof lowers it to the height of the roofing. That
 * top also keeps the gap under the roofing that a cut wall top has (ADR-0297).
 */
function stoneMesh(
  node: OpeningSceneNode,
  stone: OpeningStone,
  materials: MaterialProvider,
): THREE.Mesh {
  const { up, underRoof } = stone
  if (underRoof === undefined) {
    return new THREE.Mesh(openingBoxGeometry(node, stone), materials.material('stoneTrim'))
  }
  const extents = { ...stone, up: { min: up.min, max: up.max - SLAB_SIDE_FACE_INSET_MM } }
  const sections: GeometrySection[] = [
    { role: 'stoneTrim', positions: openingBoxPositionsBelowTop(node, extents) },
    { role: 'stoneTopUnderRoof', positions: openingBoxTopPositions(node, extents) },
  ]
  const mesh = new THREE.Mesh(
    geometryFromSections(sections),
    sections.map(({ role }) => materials.material(role)),
  )
  limitEdgeOverlay(mesh, loweredStoneLinePositions(node, extents, underRoof))
  return mesh
}

/** One mesh for each stone of an opening, in world coordinates. */
export function buildOpeningStones(
  node: OpeningSceneNode,
  stones: readonly OpeningStone[],
  materials: MaterialProvider,
): THREE.Mesh[] {
  return stones.map((stone) => {
    const mesh = stoneMesh(node, stone, materials)
    mesh.userData[OPENING_STONE_PART_KEY] = stone.part
    return mesh
  })
}
