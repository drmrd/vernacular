import { describe, expect, it } from 'vitest'

import {
  expectRing,
  houseFloor,
  houseWall,
  houseWalls,
  southBay,
} from '../bay/bay-house-test-support'
import { linePath } from '../geometry/wall-path'
import type { Point, Wall } from '../model/types'
import { wallBodyOutlines, wallGrounds } from './wall-ground'
import { deriveWallNetwork, type WallNetwork } from './wall-network'
import { floorNetworkFor, wallNetworkFor } from './wall-network-memo'

function groundIn(network: WallNetwork, id: string): readonly Point[] {
  const ground = wallGrounds(network).get(id)
  if (ground === undefined) throw new Error(`expected a ground for the wall ${id}`)
  return ground
}

const groundAmong = (walls: Wall[], id: string) => groundIn(wallNetworkFor(walls), id)

/** The south wall of the house 8000 by 6000, with walls 150 thick, between its two miters. */
const SOUTH_WALL = [
  { x: -75, y: -75 },
  { x: 8075, y: -75 },
  { x: 7925, y: 75 },
  { x: 75, y: 75 },
]

/** A partition 150 thick that ends on the middle of a wall 300 thick. */
const PARTITION_ON_A_THICKER_WALL = [
  { ...houseWall('through', { x: 3000, y: -2000 }, { x: 3000, y: 2000 }), thickness: 300 },
  houseWall('partition', { x: 0, y: 0 }, { x: 3000, y: 0 }),
]

describe('the ground that a wall is built on', () => {
  it('ends at the outer faces of the walls that it meets at its corners', () => {
    expectRing(groundAmong(houseWalls(), 'south'), SOUTH_WALL)
  })

  it('ends square at a free end', () => {
    const wall = houseWall('alone', { x: 1000, y: 0 }, { x: 1000, y: 3000 })

    expectRing(groundAmong([wall], 'alone'), [
      { x: 925, y: 0 },
      { x: 1075, y: 0 },
      { x: 1075, y: 3000 },
      { x: 925, y: 3000 },
    ])
  })

  it('goes on past a partition that divides the wall', () => {
    const partition = houseWall('partition', { x: 3000, y: 0 }, { x: 3000, y: 6000 })

    expectRing(groundAmong([...houseWalls(), partition], 'south'), SOUTH_WALL)
  })

  it('takes in the fill at a junction with a thicker wall', () => {
    expectRing(groundAmong(PARTITION_ON_A_THICKER_WALL, 'partition'), [
      { x: 0, y: -75 },
      { x: 2850, y: -75 },
      { x: 3150, y: 0 },
      { x: 2850, y: 75 },
      { x: 0, y: 75 },
    ])
  })

  it('goes on over an open stretch of the wall, where a bay stands', () => {
    expectRing(groundIn(floorNetworkFor(houseFloor([southBay()])), 'south'), SOUTH_WALL)
  })

  it('takes in an open stretch at the end of the wall, square at the end', () => {
    const wall = {
      id: 'open',
      path: linePath({ x: 0, y: 0 }, { x: 4000, y: 0 }),
      thickness: 150,
      openStretches: [{ from: 0, to: 1000, headHeight: 2100 }],
    }

    expectRing(groundIn(deriveWallNetwork([wall]), 'open'), [
      { x: 0, y: -75 },
      { x: 4000, y: -75 },
      { x: 4000, y: 75 },
      { x: 0, y: 75 },
    ])
  })

  it('is the ground of the wall that is drawn in its place, for a wall under another', () => {
    const [south, ...others] = houseWalls()

    expectRing(groundAmong([south!, ...others, { ...south!, id: 'under' }], 'under'), SOUTH_WALL)
  })

  it('is only the fill of the junction where the wall is buried in others', () => {
    const walls = [
      { ...houseWall('through', { x: -4000, y: 0 }, { x: 4000, y: 0 }), thickness: 600 },
      houseWall('north', { x: 0, y: 0 }, { x: 0, y: 3000 }),
      houseWall('stub', { x: 0, y: 0 }, { x: 150, y: 150 }),
    ]

    expectRing(groundAmong(walls, 'stub'), [
      { x: 0, y: -300 },
      { x: 75, y: 300 },
      { x: -75, y: 300 },
    ])
  })

  it('is empty for a wall that ends where it starts', () => {
    const point = { x: 500, y: 500 }

    expect(groundAmong([houseWall('point', point, point)], 'point')).toEqual([])
  })

  it('is worked out once for each network', () => {
    const network = wallNetworkFor(houseWalls())

    expect(wallGrounds(network)).toBe(wallGrounds(network))
  })
})

describe('the outline of a wall without the fills at its junctions', () => {
  it('ends at the face of the thicker wall, also after the ground was asked for', () => {
    const network = wallNetworkFor(PARTITION_ON_A_THICKER_WALL)
    wallGrounds(network)

    expectRing(wallBodyOutlines(network).get('partition') ?? [], [
      { x: 0, y: -75 },
      { x: 2850, y: -75 },
      { x: 2850, y: 75 },
      { x: 0, y: 75 },
    ])
  })

  it('is worked out once for each network', () => {
    const network = wallNetworkFor(houseWalls())

    expect(wallBodyOutlines(network)).toBe(wallBodyOutlines(network))
  })
})
