import { describe, expect, it } from 'vitest'
import type { GableEndWall } from './gable-end-walls'
import { createRoof } from './create-roof'
import {
  expectPieces,
  type PieceSpec,
  wallOn,
  wallsOf,
} from './joined-gable-end-walls-test-support'
import { oneStory } from './joined-roof-samples-test-support'
import type { Roof } from '../model/roof'

/*
 * The main roof is 12 m by 8 m with its south eave on y = 0, plate 3000, and a break 2000 above
 * the plate. Its south slope stands at 3000 + 2y up to the break at y = 1000 (5000), then at
 * 5000 + (y - 1000) / 2 up to the ridge on y = 4000 (6500).
 *
 * The wing runs from y = -1000 to y = 4000 between x = 3000 and x = 5000 on a plate at 4250. Its
 * ridge at pitch 1 is 2500 up from its eaves, at y = 1500 and 6750 high. Its gable-end walls are
 * the east wall on x = 5000 and the west wall on x = 3000. Each stands above the wing plate and
 * above the roof of the main block, so the bottom bends at the break:
 *
 *   y = 625 the lower plane reaches the plate, and the bottom starts to rise;
 *   y = 1000 the break, where the bottom rises more slowly;
 *   y = 2500 the wing roof meets the upper plane, and the wall ends.
 *
 * Each wall is 1,320,312.5 + 539,062.5 + 687,500 + 750,000 = 3,296,875 square mm.
 */
const MAIN_WIDTH_MM = 12000
const MAIN_DEPTH_MM = 8000
const MAIN_PLATE_HEIGHT_MM = 3000
const MAIN_PITCH = 2
const MAIN_BREAK_HEIGHT_MM = 2000
const MAIN_UPPER_PITCH = 0.5
const WING_PLATE_HEIGHT_MM = 4250
const WING_PITCH = 1
const WING_SOUTH_Y_MM = -1000
const WING_NORTH_Y_MM = 4000
const WING_WEST_X_MM = 3000
const WING_EAST_X_MM = 5000
const WALL_AREA_MM2 = 3_296_875

const EAST_WALL: PieceSpec[] = [
  [0, 1625, 4250, 5875, 4250, 4250],
  [1625, 2000, 5875, 6250, 4250, 5000],
  [2000, 2500, 6250, 6750, 5000, 5250],
  [2500, 3500, 6750, 5750, 5250, 5750],
]
const WEST_WALL: PieceSpec[] = [
  [1500, 2500, 5750, 6750, 5750, 5250],
  [2500, 3000, 6750, 6250, 5250, 5000],
  [3000, 3375, 6250, 5875, 5000, 4250],
  [3375, 5000, 5875, 4250, 4250, 4250],
]

function mainBlockWithABreak(): Roof {
  return createRoof({
    id: 'main',
    edges: [
      { id: 'south', start: { x: 0, y: 0 } },
      { id: 'east', start: { x: MAIN_WIDTH_MM, y: 0 } },
      { id: 'north', start: { x: MAIN_WIDTH_MM, y: MAIN_DEPTH_MM } },
      { id: 'west', start: { x: 0, y: MAIN_DEPTH_MM } },
    ],
    pitch: MAIN_PITCH,
    overhang: 0,
    rakeOverhang: 0,
    plateHeight: MAIN_PLATE_HEIGHT_MM,
    profile: { breaks: [{ height: MAIN_BREAK_HEIGHT_MM, pitchAbove: MAIN_UPPER_PITCH }] },
  })
}

function wingAcrossTheBreak(): Roof {
  return createRoof({
    id: 'wing',
    edges: [
      { id: 'south', start: { x: WING_WEST_X_MM, y: WING_SOUTH_Y_MM }, kind: 'eave' },
      { id: 'east', start: { x: WING_EAST_X_MM, y: WING_SOUTH_Y_MM }, kind: 'gable' },
      { id: 'north', start: { x: WING_EAST_X_MM, y: WING_NORTH_Y_MM }, kind: 'eave' },
      { id: 'west', start: { x: WING_WEST_X_MM, y: WING_NORTH_Y_MM }, kind: 'gable' },
    ],
    pitch: WING_PITCH,
    overhang: 0,
    rakeOverhang: 0,
    plateHeight: WING_PLATE_HEIGHT_MM,
  })
}

function wallArea({ pieces }: GableEndWall): number {
  return pieces.reduce((sum, piece) => {
    const heightAtFrom = piece.topAtFrom - piece.bottomAtFrom
    const heightAtTo = piece.topAtTo - piece.bottomAtTo
    return sum + ((piece.toMm - piece.fromMm) * (heightAtFrom + heightAtTo)) / 2
  }, 0)
}

describe('the gable-end walls of a wing whose ridge stands above the break of the main roof', () => {
  const walls = wallsOf(oneStory([mainBlockWithABreak(), wingAcrossTheBreak()]), 'wing')

  it('bends the bottom of the east wall at the break and ends it where the roofs meet', () => {
    const east = wallOn(walls, 'east')

    expectPieces(east, EAST_WALL)
    expect(wallArea(east)).toBeCloseTo(WALL_AREA_MM2)
  })

  it('bends the bottom of the west wall at the break and ends it where the roofs meet', () => {
    const west = wallOn(walls, 'west')

    expectPieces(west, WEST_WALL)
    expect(wallArea(west)).toBeCloseTo(WALL_AREA_MM2)
  })
})
