import * as THREE from 'three'
import { describe, expect, it } from 'vitest'

import type { Opening } from '../../core'
import { houseFloor, houseProject } from '../../core/bay/bay-house-test-support'
import {
  graphOf,
  roofAt,
  roofFromTheOuterFaces,
  roofWithASouthGutter,
  stoneStory,
  windowWith,
} from '../../core/scene/opening-stones-test-support'
import type { Roof } from '../../core/model/roof'
import { NeutralMaterialProvider } from '../materials/neutral-material-provider'
import { edgeOverlayLines, type OverlayLine } from '../scene/edge-overlay-lines-test-support'
import { meshesOf, worldBoxOf } from '../scene/opening-motion-test-support'
import { OPENING_STONE_PART_KEY } from '../scene/opening-stone-builder'
import { UNDER_THE_ROOF } from '../scene/wall-top-cut-test-support'

import { floorContext, onlyObject } from './element-builder-test-support'
import { openingBuilder } from './opening-element-builder'

/** Far below the gap, and far above the rounding of a mesh corner to 32 bits. */
const NEAR_MM = 0.01

interface StoneCase {
  where: string
  part: 'sill' | 'lintel'
  roofs: Roof[]
  window?: Partial<Opening>
  top: number
}

/** One stone of the window on the south wall of the house in stone, as the 3D view builds it. */
function stoneMesh({ part, roofs, window }: StoneCase): THREE.Mesh {
  const openings = [windowWith({ position: 4000, ...window })]
  const paint = stoneStory()
  const graph = graphOf({ ...houseProject(houseFloor([], { openings, roofs })), paint })
  const nodes = { wall: graph.walls, opening: graph.openings }
  const context = {
    ...floorContext(new NeutralMaterialProvider(), nodes),
    floor: graph.nodes.find((node) => node.kind === 'floor')!,
    paint,
    planGeometry: graph.planGeometry![0],
  }
  const build = openingBuilder.reconcile(graph.openings, context, undefined)
  return meshesOf(onlyObject(build)).find((mesh) => mesh.userData[OPENING_STONE_PART_KEY] === part)!
}

/** How many lines the edge overlay draws along the top of a stone, along its foot, and upright. */
function overlayOf(stone: THREE.Mesh) {
  const { min, max } = worldBoxOf(stone)
  const lines = edgeOverlayLines(stone)
  const isAt = (height: number, { from, to }: OverlayLine): boolean =>
    [from, to].every((end) => Math.abs(end.height - height) < NEAR_MM)
  return {
    alongTheTop: lines.filter((line) => isAt(max.y, line)).length,
    alongTheFoot: lines.filter((line) => isAt(min.y, line)).length,
    upright: lines.filter(({ from, to }) => Math.abs(to.height - from.height) > NEAR_MM).length,
  }
}

const EVERY_EDGE = { alongTheTop: 4, alongTheFoot: 4, upright: 4 }

describe('a stone that a roof lowers', () => {
  it.each<StoneCase>([
    {
      where: 'the lintel under the cut of its wall',
      part: 'lintel',
      roofs: [roofAt(2300)],
      top: 2252.5,
    },
    {
      where: 'the lintel under a roof that cuts nothing from its wall',
      part: 'lintel',
      roofs: [roofFromTheOuterFaces()],
      window: { height: 1600 },
      top: 2690,
    },
    {
      where: 'the lintel under the floor of a box gutter',
      part: 'lintel',
      roofs: [roofWithASouthGutter(400)],
      window: { height: 1335 },
      top: 2400,
    },
    {
      where: 'the sill under the cut of its wall',
      part: 'sill',
      roofs: [roofAt(920)],
      top: 862.5,
    },
  ])('keeps the gap and draws no line on the roofing: $where', (stoneCase) => {
    const stone = stoneMesh(stoneCase)

    expect(worldBoxOf(stone).max.y).toBeCloseTo(stoneCase.top - UNDER_THE_ROOF, 2)
    expect(overlayOf(stone)).toEqual({ ...EVERY_EDGE, alongTheTop: 0 })
  })
})

describe('a stone that no roof lowers', () => {
  it.each<StoneCase>([
    { where: 'under a roof that passes over it', part: 'lintel', roofs: [roofAt(2600)], top: 2303 },
    { where: 'below a stone that a roof lowers', part: 'sill', roofs: [roofAt(2300)], top: 900 },
    {
      where: 'at the flat top of its wall with no roof',
      part: 'lintel',
      roofs: [],
      window: { height: 1600 },
      top: 2700,
    },
    {
      where: 'at the flat top of its wall under a roof with no overhang',
      part: 'lintel',
      roofs: [roofFromTheOuterFaces(0)],
      window: { height: 1600 },
      top: 2700,
    },
  ])('keeps its height and the lines of every edge $where', (stoneCase) => {
    const stone = stoneMesh(stoneCase)

    expect(worldBoxOf(stone).max.y).toBeCloseTo(stoneCase.top, 2)
    expect(overlayOf(stone)).toEqual(EVERY_EDGE)
  })
})
