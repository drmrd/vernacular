import * as THREE from 'three'

import type { OpeningSceneNode, OpeningStone } from '../../core'
import type { MaterialProvider } from '../materials/material-provider'
import { omitCutTopEdges } from './cut-top-edges'
import { SLAB_SIDE_FACE_INSET_MM } from './geometry-utils'
import {
  openingBoxGeometry,
  openingBoxTopPositions,
  type OpeningBoxExtents,
} from './opening-fill-builder'

/** `userData` key of a stone mesh; its value is 'sill' or 'lintel'. */
export const OPENING_STONE_PART_KEY = 'openingStonePart'

/** The box of a stone, with the gap under the roofing that a cut wall top has (ADR-0297). */
function stoneExtents({ along, up, across, underRoof }: OpeningStone): OpeningBoxExtents {
  const gap = underRoof ? SLAB_SIDE_FACE_INSET_MM : 0
  return { along, up: { min: up.min, max: up.max - gap }, across }
}

/** One mesh for each stone of an opening, in world coordinates. */
export function buildOpeningStones(
  node: OpeningSceneNode,
  stones: readonly OpeningStone[],
  materials: MaterialProvider,
): THREE.Mesh[] {
  return stones.map((stone) => {
    const extents = stoneExtents(stone)
    const mesh = new THREE.Mesh(openingBoxGeometry(node, extents), materials.material('stoneTrim'))
    const top = { role: 'top' as const, positions: openingBoxTopPositions(node, extents) }
    omitCutTopEdges(mesh, [top], stone.up.max)
    mesh.userData[OPENING_STONE_PART_KEY] = stone.part
    return mesh
  })
}
