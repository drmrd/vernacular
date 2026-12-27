import { describe, expect, it } from 'vitest'

import {
  SAMPLE_BAY_INNER_CORNERS,
  SAMPLE_BAY_OUTER_CORNERS,
  expectRing,
  houseFloor,
  houseProject,
  southBay,
} from '../bay/bay-house-test-support'
import type { Point, Wall } from '../model/types'
import { deriveSceneGraph } from '../scene/scene-graph'
import { at, deriveDrawing, wallOf } from './partition-end-test-support'
import { spikesAndRepeats } from './room-at-a-wall-step-test-support'
import { deriveRooms } from './rooms'
import { isPointFootprint } from './wall-footprint'

function loopOf(corners: readonly Point[], thickness: number): Wall[] {
  return corners.map((start, side) =>
    wallOf(`side-${side}`, [start, corners[(side + 1) % corners.length]!], thickness),
  )
}

describe('the outlines of a room that has no step', () => {
  it('stay as they are for a slanted room with walls of one thickness', () => {
    const corners = [at(0, 0), at(4000, 0), at(5000, 2000), at(2000, 3500), at(0, 3000)]

    const [room] = deriveRooms(loopOf(corners, 200))

    expectRing(room?.clearPolygon ?? [], [
      at(100, 100),
      at(3938.197, 100),
      at(4865.836, 1955.279),
      at(1988.366, 3394.014),
      at(100, 2921.922),
    ])
    expectRing(room?.outerPolygon ?? [], [
      at(-100, -100),
      at(4061.803, -100),
      at(5134.164, 2044.721),
      at(2011.634, 3605.986),
      at(-100, 3078.078),
    ])
  })

  it('stay as they are for a rectangle with a partition stub', () => {
    const corners = [at(0, 0), at(2000, 0), at(4000, 0), at(4000, 3000), at(0, 3000)]
    const stub = wallOf('stub', [at(2000, 0), at(2000, 1000)], 300)

    const [room] = deriveRooms([...loopOf(corners, 300), stub])

    expectRing(room?.clearPolygon ?? [], [
      at(150, 150),
      at(2000, 150),
      at(3850, 150),
      at(3850, 2850),
      at(150, 2850),
    ])
    expectRing(room?.outerPolygon ?? [], [
      at(-150, -150),
      at(2000, -150),
      at(4150, -150),
      at(4150, 3150),
      at(-150, 3150),
    ])
  })

  it('stay as they are for a room with a bay', () => {
    const [room] = deriveSceneGraph(houseProject(houseFloor([southBay()]))).rooms

    expectRing(room?.clearPolygon ?? [], [
      at(75, 75),
      ...SAMPLE_BAY_INNER_CORNERS,
      at(7925, 75),
      at(7925, 5925),
      at(75, 5925),
    ])
    expectRing(room?.outerPolygon ?? [], [
      at(-75, -75),
      ...SAMPLE_BAY_OUTER_CORNERS,
      at(8075, -75),
      at(8075, 6075),
      at(-75, 6075),
    ])
  })
})

/** Two rooms side by side under a wall on y = 0, with the walls between them left out. */
function twoRoomsOf(thickness: number): Wall[] {
  const corners = [
    at(-4000, -3000),
    at(0, -3000),
    at(4000, -3000),
    at(4000, 0),
    at(0, 0),
    at(-4000, 0),
  ]
  return loopOf(corners, thickness)
}

const BESIDE_A_PIECE_OF_ONE_POINT = [
  {
    beside: 'a partition end buried in a 300 mm wall',
    walls: [...twoRoomsOf(300), wallOf('partition', [at(0, -3000), at(0, 100)])],
    area: 10_241_100,
  },
  {
    beside: 'a short piece of partition inside a 610 mm wall',
    walls: [
      ...twoRoomsOf(610),
      wallOf('stem', [at(0, -3000), at(0, -100)]),
      wallOf('tip', [at(0, -100), at(0, 0)]),
    ],
    area: 8_694_820,
  },
]

describe.each(BESIDE_A_PIECE_OF_ONE_POINT)('a room beside $beside', ({ walls, area }) => {
  it('has outlines with no spike and no repeated point', () => {
    const rooms = deriveRooms(walls)

    expect(deriveDrawing(walls).footprints.filter(isPointFootprint)).toHaveLength(1)
    expect(rooms).toHaveLength(2)
    for (const room of rooms) {
      expect(spikesAndRepeats(room.clearPolygon)).toEqual([])
      expect(spikesAndRepeats(room.outerPolygon)).toEqual([])
      expect(room.area).toBeCloseTo(area, 0)
    }
  })
})
