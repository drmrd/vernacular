import { describe, expect, it } from 'vitest'
import { gableEndWalls, type GableEndWall } from './gable-end-walls'
import { joinedGableEndWalls } from './joined-gable-end-walls'
import {
  crossGableRoof,
  gableAcrossHipRoof,
  mainRoof,
  oneStory,
  placedOf,
  shortGableRoof,
  twoStory,
} from './joined-roof-samples-test-support'
import type { Project } from '../model/types'
import { placedRoofBodies } from './placed-roof-bodies'
import { othersOf } from './visible-roof-faces-test-support'

type PieceSpec = [
  fromMm: number,
  toMm: number,
  topAtFrom: number,
  topAtTo: number,
  bottomAtFrom: number,
  bottomAtTo: number,
]

const NORTH_Y_PAST_THE_MAIN_RIDGE_MM = 5000
const NORTH_Y_AT_THE_MAIN_NORTH_PLANE_MM = 4000

function wallsOf(project: Pick<Project, 'floors'>, roofId: string): GableEndWall[] {
  const placed = placedOf(project, roofId)
  return joinedGableEndWalls(placed, othersOf(placedRoofBodies(project), placed))
}

function wallOn(walls: readonly GableEndWall[], edgeId: string): GableEndWall {
  const wall = walls.find((candidate) => candidate.edgeId === edgeId)
  if (wall === undefined) throw new Error(`no gable-end wall on edge ${edgeId}`)
  return wall
}

function expectPieces(wall: GableEndWall, expected: readonly PieceSpec[]): void {
  expect(wall.pieces).toHaveLength(expected.length)
  for (const [index, spec] of expected.entries()) {
    const piece = wall.pieces[index]
    const actual = [
      piece?.fromMm,
      piece?.toMm,
      piece?.topAtFrom,
      piece?.topAtTo,
      piece?.bottomAtFrom,
      piece?.bottomAtTo,
    ]
    for (const [field, value] of spec.entries()) expect(actual[field]).toBeCloseTo(value)
  }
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

describe('joinedGableEndWalls of a body with no others', () => {
  it('gives the walls that gableEndWalls gives', () => {
    const project = oneStory([crossGableRoof()])
    const placed = placedOf(project, crossGableRoof().id)

    expect(joinedGableEndWalls(placed, [])).toEqual(gableEndWalls(placed.body))
  })
})
