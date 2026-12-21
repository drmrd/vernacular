import { describe, expect, it } from 'vitest'
import type { PorchEdge } from '../model/porch'
import { porchOutlineCarriedOver } from './porch-outline-carried-over'
import {
  BAY_NEAR_EAST_END,
  BAY_NEAR_WEST_END,
  edge,
  expectCarried,
  fresh,
  kept,
  points,
  RECTANGLE,
  RECTANGLE_CORNERS,
  turned,
  withStarts,
} from './porch-outline-carried-over-test-support'

describe('porchOutlineCarriedOver when an arm makes the rectangle an L', () => {
  it('keeps the id of the edge that the arm lengthens, in line with its side', () => {
    // The arm is 3000 wide and 3000 deep south of the east half of the south edge, flush with the
    // east edge, which now runs from (6000, -3000) to (6000, 2400).
    const corners = points([0, 0], [3000, 0], [3000, -3000], [6000, -3000], [6000, 2400], [0, 2400])

    const result = porchOutlineCarriedOver(RECTANGLE, corners)

    expectCarried(result, {
      previous: RECTANGLE,
      corners,
      slots: [kept('south'), fresh(), fresh(), kept('east'), kept('north'), kept('west')],
      freshIds: ['edge-1', 'edge-2'],
    })
  })

  it('keeps the ids of the untouched edges and lengthens the west edge when the arm stands on the north edge', () => {
    // The arm is 2000 wide and 2600 deep north of the west end of the north edge, flush with the
    // west edge, which now runs from (0, 5000) to (0, 0).
    const corners = points([0, 0], [6000, 0], [6000, 2400], [2000, 2400], [2000, 5000], [0, 5000])

    const result = porchOutlineCarriedOver(RECTANGLE, corners)

    expectCarried(result, {
      previous: RECTANGLE,
      corners,
      slots: [kept('south'), kept('east'), kept('north'), fresh(), fresh(), kept('west')],
      freshIds: ['edge-1', 'edge-2'],
    })
  })
})

describe('porchOutlineCarriedOver when an arm is folded away', () => {
  const twoBaysStored: PorchEdge[] = [
    edge('south', [0, 0], 'gable'),
    edge('first-west', [500, 0]),
    edge('first-front', [500, -3000]),
    edge('first-east', [1500, -3000]),
    edge('middle', [1500, 0], 'gable'),
    edge('second-west', [3000, 0]),
    edge('second-front', [3000, -3000]),
    edge('second-east', [4000, -3000]),
    edge('last', [4000, 0], 'gable'),
    edge('east', [6000, 0], 'gable'),
    edge('north', [6000, 2400], 'abutting'),
    edge('west', [0, 2400], 'gable'),
  ]

  it('merges the three edges on one line into one with the id of the first of them', () => {
    const result = porchOutlineCarriedOver(twoBaysStored, RECTANGLE_CORNERS)

    expectCarried(result, {
      previous: RECTANGLE,
      corners: RECTANGLE_CORNERS,
      slots: [kept('south'), kept('east'), kept('north'), kept('west')],
      freshIds: [],
    })
  })

  it('gives the old ids and roof edge kinds back after a split and then a fold', () => {
    const split = porchOutlineCarriedOver(RECTANGLE, BAY_NEAR_WEST_END)

    expect(porchOutlineCarriedOver(split, RECTANGLE_CORNERS)).toEqual(RECTANGLE)
  })

  it('gives the old ids back after a split and a fold of a porch turned 30 degrees', () => {
    const previous = withStarts(RECTANGLE, turned(RECTANGLE_CORNERS))
    const split = porchOutlineCarriedOver(previous, turned(BAY_NEAR_EAST_END))

    const folded = porchOutlineCarriedOver(split, turned(RECTANGLE_CORNERS))

    expect(folded).toEqual(previous)
  })
})
