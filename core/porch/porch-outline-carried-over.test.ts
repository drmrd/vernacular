import { describe, expect, it } from 'vitest'
import { porchOutlineCarriedOver } from './porch-outline-carried-over'
import {
  BAY_NEAR_EAST_END,
  BAY_NEAR_WEST_END,
  expectCarried,
  fresh,
  kept,
  points,
  RECTANGLE,
  RECTANGLE_CORNERS,
  turned,
  withStarts,
} from './porch-outline-carried-over-test-support'

const BAY_SLOTS = [
  kept('south'),
  fresh(),
  fresh(),
  fresh(),
  fresh('gable'),
  kept('east'),
  kept('north'),
  kept('west'),
]
const BAY_IDS = ['edge-1', 'edge-2', 'edge-3', 'edge-4']

describe('porchOutlineCarriedOver of the same corners', () => {
  it('gives the old edges back', () => {
    expect(porchOutlineCarriedOver(RECTANGLE, RECTANGLE_CORNERS)).toEqual(RECTANGLE)
  })

  it('gives each edge at its corner when the corners start at another edge', () => {
    const corners = [...RECTANGLE_CORNERS.slice(2), ...RECTANGLE_CORNERS.slice(0, 2)]

    const result = porchOutlineCarriedOver(RECTANGLE, corners)

    expect(result.map((each) => each.id)).toEqual(['north', 'west', 'south', 'east'])
    const slots = [kept('north'), kept('west'), kept('south'), kept('east')]
    expectCarried(result, { previous: RECTANGLE, corners, slots, freshIds: [] })
  })
})

describe('porchOutlineCarriedOver when a side of the rectangle moves out', () => {
  it('keeps all four ids, kinds, and roof edge kinds', () => {
    const corners = points([0, -600], [6000, -600], [6000, 2400], [0, 2400])

    const result = porchOutlineCarriedOver(RECTANGLE, corners)

    const slots = [kept('south'), kept('east'), kept('north'), kept('west')]
    expectCarried(result, { previous: RECTANGLE, corners, slots, freshIds: [] })
  })
})

describe('porchOutlineCarriedOver when an arm joins one edge', () => {
  it('keeps the id on the part of the split edge that comes first, though it is the short one', () => {
    const result = porchOutlineCarriedOver(RECTANGLE, BAY_NEAR_WEST_END)

    // Edge 0 runs (0, 0) to (500, 0), 500 long; edge 4 runs (1500, 0) to (6000, 0), 4500 long.
    expectCarried(result, {
      previous: RECTANGLE,
      corners: BAY_NEAR_WEST_END,
      slots: BAY_SLOTS,
      freshIds: BAY_IDS,
    })
  })

  it('keeps the id on the part that comes first, though it is the long one', () => {
    const result = porchOutlineCarriedOver(RECTANGLE, BAY_NEAR_EAST_END)

    // Edge 0 runs (0, 0) to (4500, 0), 4500 long; edge 4 runs (5500, 0) to (6000, 0), 500 long.
    expectCarried(result, {
      previous: RECTANGLE,
      corners: BAY_NEAR_EAST_END,
      slots: BAY_SLOTS,
      freshIds: BAY_IDS,
    })
  })

  it('copies the roof edge kind of the split edge to its other part and to no new edge', () => {
    const result = porchOutlineCarriedOver(RECTANGLE, BAY_NEAR_WEST_END)

    expect(result.filter((each) => each.roofEdge === 'gable').map((each) => each.start)).toEqual([
      { x: 0, y: 0 },
      { x: 1500, y: 0 },
      { x: 6000, y: 0 },
      { x: 0, y: 2400 },
    ])
  })

  it('gives the same ids when it runs again on the same input', () => {
    expect(porchOutlineCarriedOver(RECTANGLE, BAY_NEAR_WEST_END)).toEqual(
      porchOutlineCarriedOver(RECTANGLE, BAY_NEAR_WEST_END),
    )
  })

  it('keeps the ids of a porch turned 30 degrees where its arm joins', () => {
    const previous = withStarts(RECTANGLE, turned(RECTANGLE_CORNERS))
    const corners = turned(BAY_NEAR_WEST_END)

    const result = porchOutlineCarriedOver(previous, corners)

    expectCarried(result, { previous, corners, slots: BAY_SLOTS, freshIds: BAY_IDS })
  })
})

describe('porchOutlineCarriedOver when ids are in use', () => {
  it('skips the ids already in use when it numbers the new edges', () => {
    const renamed: Record<string, string> = { west: 'edge-1', east: 'edge-3' }
    const crowded = RECTANGLE.map((each) => ({ ...each, id: renamed[each.id] ?? each.id }))

    const result = porchOutlineCarriedOver(crowded, BAY_NEAR_WEST_END)

    expectCarried(result, {
      previous: crowded,
      corners: BAY_NEAR_WEST_END,
      slots: [
        kept('south'),
        fresh(),
        fresh(),
        fresh(),
        fresh('gable'),
        kept('edge-3'),
        kept('north'),
        kept('edge-1'),
      ],
      freshIds: ['edge-2', 'edge-4', 'edge-5', 'edge-6'],
    })
  })

  it('gives an edge split in three parts its old id once and a copy to each other part', () => {
    const corners = points(
      [0, 0],
      [500, 0],
      [500, -3000],
      [1500, -3000],
      [1500, 0],
      [3000, 0],
      [3000, -3000],
      [4000, -3000],
      [4000, 0],
      [6000, 0],
      [6000, 2400],
      [0, 2400],
    )

    const result = porchOutlineCarriedOver(RECTANGLE, corners)

    expectCarried(result, {
      previous: RECTANGLE,
      corners,
      slots: [
        kept('south'),
        fresh(),
        fresh(),
        fresh(),
        fresh('gable'),
        fresh(),
        fresh(),
        fresh(),
        fresh('gable'),
        kept('east'),
        kept('north'),
        kept('west'),
      ],
      freshIds: ['edge-1', 'edge-2', 'edge-3', 'edge-4', 'edge-5', 'edge-6', 'edge-7', 'edge-8'],
    })
  })
})
