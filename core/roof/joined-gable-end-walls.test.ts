import { describe, expect, it } from 'vitest'
import type { Porch } from '../model/porch'
import type { Point } from '../model/types'
import { gableEndWalls } from './gable-end-walls'
import { joinedGableEndWalls } from './joined-gable-end-walls'
import { expectPieces, wallOn, wallsOf } from './joined-gable-end-walls-test-support'
import {
  crossGableRoof,
  gableAcrossHipRoof,
  joinedSamplePorch,
  mainRoof,
  oneStory,
  placedOf,
  shortGableRoof,
  twoStory,
} from './joined-roof-samples-test-support'

const NORTH_Y_PAST_THE_MAIN_RIDGE_MM = 5000
const NORTH_Y_AT_THE_MAIN_NORTH_PLANE_MM = 4000
const PORCH_SOUTH_Y_MM = -2000
const PORCH_NORTH_Y_INTO_THE_HOUSE_MM = 200
const PORCH_WEST_X_MM = 2000
const PORCH_EAST_X_MM = 8000

/** A porch with a gable on its south and north edges, whose north edge lies 200 mm inside the main roof. */
function gabledPorchReachingIntoTheHouse(): Porch {
  const corner = (id: string, start: Point, roofEdge?: 'gable') => ({
    id,
    start,
    kind: 'open' as const,
    ...(roofEdge ? { roofEdge } : {}),
  })
  const southWest = { x: PORCH_WEST_X_MM, y: PORCH_SOUTH_Y_MM }
  const southEast = { x: PORCH_EAST_X_MM, y: PORCH_SOUTH_Y_MM }
  const northEast = { x: PORCH_EAST_X_MM, y: PORCH_NORTH_Y_INTO_THE_HOUSE_MM }
  const northWest = { x: PORCH_WEST_X_MM, y: PORCH_NORTH_Y_INTO_THE_HOUSE_MM }
  return joinedSamplePorch({
    outline: [
      corner('south', southWest, 'gable'),
      corner('east', southEast),
      corner('north', northEast, 'gable'),
      corner('west', northWest),
    ],
  })
}

describe('joinedGableEndWalls of a cross gable on a hip roof', () => {
  const project = oneStory([mainRoof(), crossGableRoof()])

  it('gives the south wall in two pieces and no north wall, where the main roof is higher', () => {
    const walls = wallsOf(project, crossGableRoof().id)

    expect(walls.map(({ edgeId }) => edgeId)).toEqual(['south'])
    expectPieces(wallOn(walls, 'south'), [
      [0, 2000, 2700, 3700, 2700, 2700],
      [2000, 4000, 3700, 2700, 2700, 2700],
    ])
  })
})

describe('joinedGableEndWalls of a short gable under the main roof', () => {
  it('raises the bottom of the north wall to the main south plane and drops the part below it', () => {
    const project = oneStory([mainRoof(), shortGableRoof()])

    expectPieces(wallOn(wallsOf(project, shortGableRoof().id), 'north'), [
      [1000, 2000, 3200, 3700, 3200, 3200],
      [2000, 3000, 3700, 3200, 3200, 3200],
    ])
  })

  it('raises the bottom to the main north plane when the north edge is past the main ridge', () => {
    const project = oneStory([mainRoof(), crossGableRoof(NORTH_Y_PAST_THE_MAIN_RIDGE_MM)])

    expectPieces(wallOn(wallsOf(project, crossGableRoof().id), 'north'), [
      [1000, 2000, 3200, 3700, 3200, 3200],
      [2000, 3000, 3700, 3200, 3200, 3200],
    ])
  })

  it('leaves out the north wall when the main roof is as high as the top of the gable', () => {
    const project = oneStory([mainRoof(), crossGableRoof(NORTH_Y_AT_THE_MAIN_NORTH_PLANE_MM)])

    const walls = wallsOf(project, crossGableRoof().id)

    expect(walls.map(({ edgeId }) => edgeId)).toEqual(['south'])
  })
})

describe('joinedGableEndWalls of a wing under the main roof', () => {
  it('keeps the bottom of the north wall at the plate, past the wall of the main roof', () => {
    const walls = wallsOf(twoStory(), 'roof-wing')

    expect(walls.map(({ edgeId }) => edgeId)).toEqual(['north'])
    expectPieces(wallOn(walls, 'north'), [
      [0, 2000, 2700, 3700, 2700, 2700],
      [2000, 4000, 3700, 2700, 2700, 2700],
    ])
  })
})

describe('joinedGableEndWalls of a wall that crosses the hip of the main roof', () => {
  it('starts a new piece where the bottom breaks along the wall', () => {
    const project = oneStory([mainRoof(), gableAcrossHipRoof()])

    expectPieces(wallOn(wallsOf(project, gableAcrossHipRoof().id), 'north'), [
      [1000, 2500, 3200, 3950, 3200, 3200],
      [2500, 3000, 3950, 3700, 3200, 3200],
      [3000, 4000, 3700, 3200, 3200, 2700],
      [4000, 5000, 3200, 2700, 2700, 2700],
    ])
  })
})

describe('joinedGableEndWalls of a gabled porch against the main roof', () => {
  const project = oneStory([mainRoof()], [gabledPorchReachingIntoTheHouse()])
  const walls = wallsOf(project, 'porch-joined')

  // Piece columns: from, to, height at each end, bottom at each end. The porch is 6000 mm wide, so
  // its gable peaks 3000 mm in at the plate (2150) plus 750 (a 0.25 pitch over half the width).
  it('keeps the bottom at the porch plate where no other body is under the wall', () => {
    expectPieces(wallOn(walls, 'south'), [
      [0, 3000, 2150, 2900, 2150, 2150],
      [3000, 6000, 2900, 2150, 2150, 2150],
    ])
  })

  // The main south plane is 2800 at the north wall (y = 200), above the 2150 plate, so the wall
  // starts where the gable reaches 2800 and peaks at 2900 at x = 3000.
  it('raises the bottom to the main south plane under the wall and keeps only the part above it', () => {
    expectPieces(wallOn(walls, 'north'), [
      [2600, 3000, 2800, 2900, 2800, 2800],
      [3000, 3400, 2900, 2800, 2800, 2800],
    ])
  })
})

describe('joinedGableEndWalls of a body with no others', () => {
  it('gives the walls that gableEndWalls gives', () => {
    const project = oneStory([crossGableRoof()])
    const placed = placedOf(project, crossGableRoof().id)

    expect(joinedGableEndWalls(placed, [])).toEqual(gableEndWalls(placed.body))
  })
})
