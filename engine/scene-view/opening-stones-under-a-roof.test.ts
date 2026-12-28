import * as THREE from 'three'
import { describe, expect, it } from 'vitest'

import { worldToPlan, type Opening } from '../../core'
import { houseFloor, houseProject } from '../../core/bay/bay-house-test-support'
import {
  graphOf,
  roofAt,
  roofFromTheOuterFaces,
  roofOutOfSquare,
  roofOverTheEastEnd,
  roofOverTheMiddleOfTheWindow,
  roofThatRisesAlongTheEastWall,
  roofWithASouthGutter,
  stoneStory,
  windowWith,
  withGables,
} from '../../core/scene/opening-stones-test-support'
import type { Roof } from '../../core/model/roof'
import { NeutralMaterialProvider } from '../materials/neutral-material-provider'
import { gutterFloorRole } from '../materials/role-appearance'
import { edgeOverlayLines, type OverlayLine } from '../scene/edge-overlay-lines-test-support'
import { meshesOf, worldBoxOf } from '../scene/opening-motion-test-support'
import { OPENING_STONE_PART_KEY } from '../scene/opening-stone-builder'
import { UNDER_THE_ROOF } from '../scene/wall-top-cut-test-support'
import { readPositions } from '../testing'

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
function overlayOf(stone: THREE.Mesh, lines = edgeOverlayLines(stone)) {
  const { min, max } = worldBoxOf(stone)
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
      // At x 4600 the front is 106.5 out from the plate line. The roofing rises 1.5 westward.
      where: 'the lintel under an eave that is a little out of square with its wall',
      part: 'lintel',
      roofs: [roofOutOfSquare(2700, 20)],
      window: { height: 1600 },
      top: 2646.75,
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

/** A run along the wall of a stone, from its lower end. */
type Stretch = [number, number]

interface ClearStretchCase extends StoneCase {
  /** The plan axis that the wall runs along, and where the front of the stone is across it. */
  along: 'x' | 'y'
  front: number
  /** Where the top of the stone is clear of the roofing, and the ends of the stone in there. */
  clear: Stretch[]
  clearEnd: number[]
}

/** The lines along the top of a stone: along its front, along its back, and across it. */
function topLinesOf(lines: OverlayLine[], top: number, { along, front }: ClearStretchCase) {
  const across = along === 'x' ? 'y' : 'x'
  const atTop = lines.filter(({ from, to }) =>
    [from, to].every((end) => Math.abs(end.height - top) < NEAR_MM),
  )
  const isAcross = ({ from, to }: OverlayLine) => Math.abs(to[along] - from[along]) < NEAR_MM
  const isAtFront = ({ from }: OverlayLine) => Math.abs(from[across] - front) < NEAR_MM
  const stretchOf = ({ from, to }: OverlayLine): Stretch => [
    Math.round(Math.min(from[along], to[along])),
    Math.round(Math.max(from[along], to[along])),
  ]
  const runs = atTop.filter((line) => !isAcross(line))
  const inOrder = (stretches: Stretch[]) => stretches.sort(([a], [b]) => a - b)
  return {
    front: inOrder(runs.filter(isAtFront).map(stretchOf)),
    back: inOrder(runs.filter((line) => !isAtFront(line)).map(stretchOf)),
    across: atTop
      .filter(isAcross)
      .map(({ from }) => Math.round(from[along]))
      .sort((a, b) => a - b),
  }
}

describe('a stone that a roof lowers along a part of its top', () => {
  it.each<ClearStretchCase>([
    {
      // The roof meets the lintel at its south end only and climbs 1 in 2 from there.
      where: 'under a rake that climbs away from one end',
      part: 'lintel',
      roofs: [roofThatRisesAlongTheEastWall(1720)],
      window: { hostWallId: 'east', position: 1600 },
      top: 2220,
      along: 'y',
      front: 8095,
      clear: [[1010, 2200]],
      clearEnd: [2200],
    },
    {
      // Less than half is left at the south end, so the lintel starts at y 1043 and not at 1000.
      where: 'under a rake that takes the low end of the lintel',
      part: 'lintel',
      roofs: [roofThatRisesAlongTheEastWall(1680)],
      window: { hostWallId: 'east', position: 1600 },
      top: 2201.5,
      along: 'y',
      front: 8095,
      clear: [[1053, 2200]],
      clearEnd: [2200],
    },
    {
      // The roof starts at x 4500 and its gable end reaches 400 farther west.
      where: 'under a roof that ends over the lintel',
      part: 'lintel',
      roofs: [withGables(roofOverTheEastEnd(), ['roof-west'])],
      window: { position: 4100, height: 1600 },
      top: 2690,
      along: 'x',
      front: -95,
      clear: [[3500, 4100]],
      clearEnd: [3500],
    },
    {
      // The same roof so low that the flat top of the wall is only 4 above the lintel.
      where: 'under a low roof that ends over the lintel, just below the flat top of the wall',
      part: 'lintel',
      roofs: [withGables(roofOverTheEastEnd(0.2), ['roof-west'])],
      window: { position: 4100, height: 1600 },
      top: 2696,
      along: 'x',
      front: -95,
      clear: [[3500, 4100]],
      clearEnd: [3500],
    },
    {
      // The strip of roof and its rakes cover x 3700 to 4300 of a lintel from 3400 to 4600.
      where: 'under a roof over the middle of the lintel',
      part: 'lintel',
      roofs: [roofOverTheMiddleOfTheWindow()],
      window: { position: 4000, height: 1600 },
      top: 2690,
      along: 'x',
      front: -95,
      clear: [
        [3400, 3700],
        [4300, 4600],
      ],
      clearEnd: [3400, 4600],
    },
    {
      // The roofing rises 0.0075 per mm westward, so it is 5 up at 667 from the east end.
      where: 'under an eave so far out of square that the far end clears the roofing',
      part: 'lintel',
      roofs: [roofOutOfSquare(2700, 120)],
      window: { position: 4000, height: 1600 },
      top: 2618.01,
      along: 'x',
      front: -95,
      clear: [[3400, 3933]],
      clearEnd: [3400],
    },
  ])('draws the top lines only where the top is clear of the roofing: $where', (stoneCase) => {
    const stone = stoneMesh(stoneCase)
    const lines = edgeOverlayLines(stone)
    const { max } = worldBoxOf(stone)

    expect(max.y).toBeCloseTo(stoneCase.top - UNDER_THE_ROOF, 2)
    expect(topLinesOf(lines, max.y, stoneCase)).toEqual({
      front: stoneCase.clear,
      back: stoneCase.clear,
      across: stoneCase.clearEnd,
    })
    expect(overlayOf(stone, lines)).toMatchObject({ alongTheFoot: 4, upright: 4 })
  })
})

const CORNERS_OF_A_TRIANGLE = 3

/** Each drawn triangle of a mesh, with its corners on the plan and the material that draws it. */
function facesOf(mesh: THREE.Mesh) {
  mesh.updateMatrixWorld(true)
  const geometry = mesh.geometry.index ? mesh.geometry.toNonIndexed() : mesh.geometry
  const corners = readPositions(geometry).map(({ x, y, z }) => {
    const world = new THREE.Vector3(x, y, z).applyMatrix4(mesh.matrixWorld)
    return { ...worldToPlan(world), height: world.y }
  })
  const materialAt = (first: number): THREE.Material => {
    if (!Array.isArray(mesh.material)) return mesh.material
    const group = geometry.groups.find(
      ({ start, count }) => first >= start && first < start + count,
    )!
    return mesh.material[group.materialIndex!]!
  }
  return Array.from({ length: corners.length / CORNERS_OF_A_TRIANGLE }, (_, index) => {
    const first = index * CORNERS_OF_A_TRIANGLE
    return {
      corners: corners.slice(first, first + CORNERS_OF_A_TRIANGLE),
      material: materialAt(first),
    }
  })
}

type Corner = ReturnType<typeof facesOf>[number]['corners'][number]

/** The materials of the faces of which every corner is at `value`. */
function materialsAt(mesh: THREE.Mesh, axis: keyof Corner, value: number): THREE.Material[] {
  return facesOf(mesh)
    .filter(({ corners }) => corners.every((corner) => Math.abs(corner[axis] - value) < NEAR_MM))
    .map(({ material }) => material)
}

describe('the faces of a lintel under the floor of a box gutter', () => {
  const underTheGutter = (): THREE.Mesh =>
    stoneMesh({
      where: 'the lintel under the floor of a box gutter',
      part: 'lintel',
      roofs: [roofWithASouthGutter(400)],
      window: { height: 1335 },
      top: 2400,
    })

  it('draws the top farther back in depth than the gutter floor', () => {
    const stone = underTheGutter()
    const floor = new NeutralMaterialProvider().material(gutterFloorRole('copper'))

    const tops = materialsAt(stone, 'height', worldBoxOf(stone).max.y)

    expect(tops.length).toBeGreaterThan(0)
    for (const top of tops) {
      expect(top.polygonOffset).toBe(true)
      expect(top.polygonOffsetFactor).toBeGreaterThan(floor.polygonOffsetFactor)
      expect(top.polygonOffsetUnits).toBeGreaterThan(floor.polygonOffsetUnits)
    }
  })

  it('draws the front and the ends with no depth bias', () => {
    const stone = underTheGutter()

    const upright = [
      ...materialsAt(stone, 'y', -95),
      ...materialsAt(stone, 'x', 3400),
      ...materialsAt(stone, 'x', 4600),
    ]

    // Two triangles for the front and two for each end.
    expect(upright).toHaveLength(6)
    expect(upright.map((material) => material.polygonOffset)).not.toContain(true)
  })
})
