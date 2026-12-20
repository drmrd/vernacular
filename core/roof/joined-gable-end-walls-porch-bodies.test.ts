import { describe, expect, it } from 'vitest'
import type { Porch } from '../model/porch'
import { wrapAroundPorch } from '../porch/porch-inside-corner-samples-test-support'
import { porchRoofBodies } from '../porch/porch-roof-bodies'
import { joinedGableEndWalls } from './joined-gable-end-walls'
import { sampleFloor } from './joined-roof-samples-test-support'
import { placedRoofBodyOf, type PlacedRoofBody } from './placed-roof-bodies'
import { othersOf } from './visible-roof-faces-test-support'

function withGable(porch: Porch, edgeId: string): Porch {
  return {
    ...porch,
    outline: porch.outline.map((edge) =>
      edge.id === edgeId ? { ...edge, roofEdge: 'gable' as const } : edge,
    ),
  }
}

/** The bodies of the porch as the pass places them, one for each rectangle, in the order listed. */
function placedBodiesOf(porch: Porch): PlacedRoofBody[] {
  const floor = sampleFloor('ground', 0)
  return porchRoofBodies(porch).map((roof, order) =>
    placedRoofBodyOf({ source: porch, roof }, floor, order),
  )
}

/** The area of the walls of every body of the porch on the edge, in square millimeters. */
function wallAreaOnEdge(porch: Porch, edgeId: string): number {
  const placed = placedBodiesOf(porch)
  return placed
    .flatMap((body) => joinedGableEndWalls(body, othersOf(placed, body)))
    .filter((wall) => wall.edgeId === edgeId)
    .flatMap((wall) => wall.pieces)
    .reduce((area, piece) => {
      const averageHeight =
        (piece.topAtFrom - piece.bottomAtFrom + piece.topAtTo - piece.bottomAtTo) / 2
      return area + (piece.toMm - piece.fromMm) * averageHeight
    }, 0)
}

/**
 * The wrap-around porch has a plate at 2400 and a pitch of 0.25. Its south arm is [-2000, 10000]
 * by [-2000, 0] and its west arm [-2000, 0] by [-2000, 6000], and the two meet on x = -2000. With a
 * gable on the west edge, the wall stands on x = -2000 from y = -2000 to 6000, as high above the
 * plate as the slope of the south eave: 0.25 * (y + 2000) up to the ridge at y = 2000, 1000 high,
 * and back down to nothing at y = 6000. That is a triangle 8000 long and 1000 high.
 */
describe('the gable-end walls of two bodies of one porch whose gable sides lie on one line', () => {
  const WEST_WALL_AREA_MM2 = (8000 * 1000) / 2

  it('draw the whole wall once, also where the two bodies hold each other under the gable', () => {
    const porch = withGable(wrapAroundPorch(), 'west')

    expect(wallAreaOnEdge(porch, 'west')).toBeCloseTo(WEST_WALL_AREA_MM2, 0)
  })

  it('leave the wall of a gable side that only one body lies along as it was', () => {
    const porch = withGable(wrapAroundPorch(), 'east-end')
    const triangleOverTheSouthArmEnd = (2000 * 500) / 2

    expect(wallAreaOnEdge(porch, 'east-end')).toBeCloseTo(triangleOverTheSouthArmEnd, 0)
  })
})
