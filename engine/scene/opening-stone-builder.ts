import * as THREE from 'three'

import type { OpeningSceneNode, OpeningStone } from '../../core'
import type { MaterialProvider } from '../materials/material-provider'
import { openingBoxGeometry } from './opening-fill-builder'

/** `userData` key of a stone mesh; its value is 'sill' or 'lintel'. */
export const OPENING_STONE_PART_KEY = 'openingStonePart'

/** One mesh for each stone of an opening, in world coordinates. */
export function buildOpeningStones(
  node: OpeningSceneNode,
  stones: readonly OpeningStone[],
  materials: MaterialProvider,
): THREE.Mesh[] {
  return stones.map((stone) => {
    const mesh = new THREE.Mesh(openingBoxGeometry(node, stone), materials.material('stoneTrim'))
    mesh.userData[OPENING_STONE_PART_KEY] = stone.part
    return mesh
  })
}
