import { describe, expect, it } from 'vitest'
import { ceilingCovers } from '../index'
import type { FinishRegionInput } from '../index'
import type { FinishRegion, FinishRegionScope } from '../model/finish-regions'
import {
  border,
  ceilingPieces,
  expectFilled,
  less,
  rect,
  together,
  type Shape,
} from './finish-region-ceiling-covers-test-support'
import {
  LEFT,
  OUTSIDE,
  RIGHT,
  houseInput,
  houseWallsBetween,
} from './finish-region-covers-test-support'
import type { Piece } from './finish-region-pieces-test-support'
import { DEPTH_MM, WIDTH_MM, wall } from './outdoor-faces-test-support'
import { AROUND_LEFT_ROOM, faceLines } from './scope-faces-test-support'

const PARTITION_X_MM = 3000
const MOVED_PARTITION_X_MM = 3500
const WIDE_MM = 450
const NARROW_MM = 200
/** From the center line of a wall of 100 mm to its face. */
const FACE_MM = 50

function cornice(id: string, scope: FinishRegionScope, depthMm = WIDE_MM): FinishRegion {
  return { id, scope, parts: [border(depthMm)] }
}

/** The border of the room between the walls whose center lines stand at the two x positions. */
function borderBetween(westX: number, eastX: number, depthMm = WIDE_MM): Shape {
  const west = westX + FACE_MM
  const east = eastX - FACE_MM
  const north = DEPTH_MM - FACE_MM
  return less(
    rect([west, east], [FACE_MM, north]),
    rect([west + depthMm, east - depthMm], [FACE_MM + depthMm, north - depthMm]),
  )
}

const bordersOfBothRooms = (partitionX: number): Shape =>
  together(borderBetween(0, partitionX), borderBetween(partitionX, WIDTH_MM))

/** The house with a border in each room, with the partition at the x position. */
function dividedAt(partitionX: number): FinishRegionInput {
  const partition = wall('partition', { x: partitionX, y: 0 }, { x: partitionX, y: DEPTH_MM })
  return houseInput({
    walls: [...houseWallsBetween(), partition],
    regions: [cornice('left-cornice', LEFT), cornice('right-cornice', RIGHT)],
  })
}

function piecesOfRegion(input: FinishRegionInput, regionId: string): Piece[] {
  return ceilingCovers(input)
    .flatMap(({ covers }) => covers)
    .filter(({ surface }) => surface.kind === 'finish-region' && surface.regionId === regionId)
    .flatMap(({ pieces }) => pieces)
}

describe('areas asked of one plan geometry', () => {
  it('covers the border of each of two rooms in its own room', () => {
    const pieces = ceilingPieces(dividedAt(PARTITION_X_MM))

    expectFilled(pieces, bordersOfBothRooms(PARTITION_X_MM))
  })

  it('covers each of two regions of one room to its own depth', () => {
    const regions = [cornice('wide', LEFT), cornice('narrow', LEFT, NARROW_MM)]
    const input = houseInput({ regions })

    expectFilled(piecesOfRegion(input, 'wide'), borderBetween(0, PARTITION_X_MM))
    expectFilled(piecesOfRegion(input, 'narrow'), borderBetween(0, PARTITION_X_MM, NARROW_MM))
  })

  it.each([
    ['the left room, the outside, and the left room', [LEFT, OUTSIDE, LEFT]],
    ['the outside, the left room, and the outside', [OUTSIDE, LEFT, OUTSIDE]],
  ])('lists the faces of %s, asked in that order', (_, scopes) => {
    const outsideAlone = faceLines(houseInput(), OUTSIDE)
    const input = houseInput()

    const asked = scopes.map((scope) => faceLines(input, scope))

    expect(asked).toEqual(scopes.map((scope) => (scope === LEFT ? AROUND_LEFT_ROOM : outsideAlone)))
  })

  it('covers each of two plans with the same ids in its own rooms', () => {
    const plans = [PARTITION_X_MM, MOVED_PARTITION_X_MM].map((x) => ({ x, input: dividedAt(x) }))

    for (const { x, input } of [...plans, plans[0]!]) {
      expectFilled(ceilingPieces(input), bordersOfBothRooms(x))
    }
  })
})
