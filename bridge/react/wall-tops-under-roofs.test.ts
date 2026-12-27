import { describe, expect, it } from 'vitest'

import {
  createSceneGraphDeriver,
  deriveSceneGraph,
  type Project,
  type SceneGraph,
} from '../../core'
import { UNDER_THE_ROOF } from '../../engine/scene/wall-top-cut-test-support'
import {
  cutWallTops,
  FILL_NAME,
  hasRoof,
  linesDrawnAlongTheRoof,
  meshesAboveTheRoof,
  meshesWithAWrongTop,
  wallMeshCorners,
  withFlatWallTops,
} from '../../engine/scene/walls-under-roofs-test-support'

import { edgeCourtyardProject } from './edge-courtyard-harness-fixtures'
import { everyRoofProject } from './every-roof-harness-fixtures'
import { HARNESS_FIXTURES } from './harness-fixtures'
import { buildChimneyRoofProject } from './roof-harness-fixtures'

/**
 * The outline of the roof is on the center line of a 114 mm wall, and the roof falls 1 in 2, so
 * at the outer face of the wall it is this far below the plate.
 */
const OVER_HALF_A_WALL = 28.5
/** A garden wall runs out under an eave that is this far below its top. */
const UNDER_AN_EAVE = 300
/**
 * The outline of the roof of the wing is on the center line of a 200 mm wall, and at the outer face
 * of that wall the roof is this far below the plate.
 */
const OVER_HALF_A_THICK_WALL = 75

const FOUR_WALLS = ['south', 'east', 'north', 'west']
const UPPER_WALLS_OF_THE_JOINED_ROOFS = [0, 1, 2, 3, 4, 5, 6, 7].map((index) => `upper-${index}`)
const NO_WALL: Record<string, number> = {}

const each = (walls: readonly string[], drop: number): Record<string, number> =>
  Object.fromEntries(walls.map((wall) => [`wall:${wall}`, drop]))

const EVERY_ROOF_BUILDING = {
  ...each(['wing-1'], UNDER_AN_EAVE),
  ...each(['wing-back-0'], OVER_HALF_A_THICK_WALL),
}

/**
 * For each fixture, the walls that a roof cuts, by wall node id: how far the roof is below the
 * flat top of the wall at the lowest point of that top, in millimeters. A wall that is not named
 * keeps its flat top. A wall is named also when the roof cuts only a part of it, as at the two
 * ends of a gable wall under the eaves.
 */
const CUT_WALLS: readonly (readonly [string, Record<string, number>])[] = [
  ['hip-roof', each(FOUR_WALLS, OVER_HALF_A_WALL)],
  ['gable-roof', each(FOUR_WALLS, OVER_HALF_A_WALL)],
  ['chimney-roof', each(FOUR_WALLS, OVER_HALF_A_WALL)],
  [
    'joined-roofs',
    each(
      ['wing-south', 'wing-far', 'wing-north', ...UPPER_WALLS_OF_THE_JOINED_ROOFS],
      OVER_HALF_A_WALL,
    ),
  ],
  ['porch', NO_WALL],
  ['porch-steps-ghost', NO_WALL],
  ['porch-steps-ghost-floating', NO_WALL],
  ['porch-inside-corner', NO_WALL],
  ['porch-roof-join', each(FOUR_WALLS, OVER_HALF_A_WALL)],
  ['porch-mansard', each(FOUR_WALLS, OVER_HALF_A_WALL)],
  // The roof of the house cuts all four walls. The roof of the porch ends against the south and
  // the west wall far below their tops and cuts neither: a cut by it would be hundreds deep.
  ['porch-wrap-around', each(FOUR_WALLS, OVER_HALF_A_WALL)],
  ['porch-mansard-wrap-around', each(FOUR_WALLS, OVER_HALF_A_WALL)],
  // The roof of the bay on the ground story cuts no wall of the story above it.
  [
    'canted-bay-roof',
    each(
      ['ground-1', 'ground-2', 'ground-3', 'upper-0', 'upper-1', 'upper-2', 'upper-3'],
      OVER_HALF_A_WALL,
    ),
  ],
  ['every-roof-building', EVERY_ROOF_BUILDING],
  ['every-roof-building-rear', EVERY_ROOF_BUILDING],
  ['two-plane-roof-house', NO_WALL],
  ['box-gutter-house', NO_WALL],
  ['edge-courtyard-roof', each(['yard-west', 'yard-east'], UNDER_AN_EAVE)],
  ['shed-roof-upper-porch', NO_WALL],
  ['story-joint', NO_WALL],
  ['story-joint-interior', NO_WALL],
  ['story-joint-painted', NO_WALL],
]

/** A roof cuts the junction fill beside `wing-back-0` of these. */
const ROOF_CUTS_A_FILL = ['every-roof-building', 'every-roof-building-rear']

/** No roof surface comes near a wall of these, not even past the end of one. */
const OUT_OF_REACH_OF_EVERY_ROOF = ['story-joint', 'story-joint-interior', 'story-joint-painted']

const ROOFED: readonly (readonly [string, SceneGraph])[] = Object.entries(HARNESS_FIXTURES).filter(
  ([, graph]) => hasRoof(graph),
)

function fixture(name: string): SceneGraph {
  const found = ROOFED.find(([roofed]) => roofed === name)
  if (found === undefined) throw new Error(`No harness fixture with a roof is named ${name}.`)
  return found[1]
}

describe('the walls of the harness fixtures with a roof', () => {
  it('names only fixtures that hold a roof, on a house or on a porch', () => {
    const roofed = ROOFED.map(([name]) => name)

    expect(roofed).toEqual(expect.arrayContaining(CUT_WALLS.map(([name]) => name)))
  })

  it.each(ROOFED)(
    '%s: no wall, junction fill, or head band stands above the roof over it',
    (_name, graph) => {
      expect(meshesAboveTheRoof(graph)).toEqual([])
    },
  )

  it.each(ROOFED)(
    '%s: the top of each wall, junction fill, and head band is flat or just under the roof',
    (_name, graph) => {
      expect(meshesWithAWrongTop(graph)).toEqual([])
    },
  )

  it.each(ROOFED)(
    '%s: the edge overlay draws no line of a cut wall top just under the roof',
    (_name, graph) => {
      expect(linesDrawnAlongTheRoof(graph)).toEqual({})
    },
  )

  it.each(ROOFED.filter(([name]) => !ROOF_CUTS_A_FILL.includes(name)))(
    '%s: the junction fills are built as without a roof',
    (_name, graph) => {
      const fillsOf = (walls: SceneGraph) => wallMeshCorners(walls).get(FILL_NAME)

      expect(fillsOf(graph)).toEqual(fillsOf(withFlatWallTops(graph)))
    },
  )

  it.each(CUT_WALLS)('%s: the roof lowers the top of each wall it is over', (name, drops) => {
    const cut = cutWallTops(fixture(name))

    expect(Object.keys(cut).sort()).toEqual(Object.keys(drops).sort())
    for (const [wall, drop] of Object.entries(drops)) {
      expect(cut[wall], wall).toBeCloseTo(drop + UNDER_THE_ROOF, 2)
    }
  })

  // A wall with a flat top can carry a cut that lies only past its end, inside a corner (ADR-0297
  // decision 8). Its meshes are then the same as without the cut, corner for corner.
  it.each(CUT_WALLS)('%s: a wall that no roof lowers is built as without a roof', (name, drops) => {
    const graph = fixture(name)
    const flat = graph.walls.map((wall) => wall.id).filter((id) => !(id in drops))
    const cornersOf = (walls: SceneGraph): (number[] | undefined)[] => {
      const corners = wallMeshCorners(walls)
      return flat.map((id) => corners.get(id))
    }

    expect(cornersOf(graph)).toEqual(cornersOf(withFlatWallTops(graph)))
  })

  it.each(OUT_OF_REACH_OF_EVERY_ROOF)('%s: no wall node carries a cut', (name) => {
    const cut = fixture(name).walls.filter((wall) => wall.topCut !== undefined)

    expect(cut.map((wall) => wall.id)).toEqual([])
  })
})

describe('the walls that the cached deriver gives a building with a roof', () => {
  const projects: readonly (readonly [string, () => Project])[] = [
    ['a hip roof', buildChimneyRoofProject],
    ['every kind of roof', everyRoofProject],
    ['a roof with a courtyard at its edge', edgeCourtyardProject],
  ]

  it.each(projects)('%s: are the walls of the pure projection', (_name, build) => {
    const project = build()

    expect(createSceneGraphDeriver()(project).walls).toEqual(deriveSceneGraph(project).walls)
  })

  it.each(projects)('%s: do not stand above the roof over them', (_name, build) => {
    expect(meshesAboveTheRoof(createSceneGraphDeriver()(build()))).toEqual([])
  })
})
