import { describe, expect, it } from 'vitest'

import { junctionFills, wallFootprints, wallJunctions } from '../index'
import { type Arm, armWalls } from './mixed-junction-test-support'
import { networkWallsOf, todaysGraphAndThickness } from './plan-geometry-test-support'
import { deriveWallNetwork } from './wall-network'

const SHAPES: { shape: string; arms: Arm[] }[] = [
  {
    shape: 'a thin wall past the corner of two thick ones',
    arms: [
      [300, 0],
      [300, 90],
      [114, 180],
    ],
  },
  {
    shape: 'two partitions inside a thick end',
    arms: [
      [450, 0],
      [114, 45],
      [114, 20],
    ],
  },
  {
    shape: 'two partitions that overlap on one face',
    arms: [
      [450, 0],
      [114, 40],
      [114, 60],
    ],
  },
  {
    shape: 'a plain T',
    arms: [
      [300, 0],
      [300, 180],
      [114, 90],
    ],
  },
]

describe.each(SHAPES)('wallJunctions for $shape', ({ arms }) => {
  const walls = armWalls(arms)
  const { graph, thicknessByEdge } = todaysGraphAndThickness(walls)

  it('gives the footprints and fills of the two separate derivations', () => {
    expect(wallJunctions(graph, thicknessByEdge)).toEqual({
      footprints: wallFootprints(graph, thicknessByEdge),
      fills: junctionFills(graph, thicknessByEdge),
    })
  })

  it('gives the footprints and fills of the wall network, also from its fans', () => {
    const { footprints, fills, fans } = deriveWallNetwork(networkWallsOf(walls))

    expect(wallJunctions(graph, thicknessByEdge)).toEqual({ footprints, fills })
    expect(wallJunctions(graph, thicknessByEdge, { fans })).toEqual({ footprints, fills })
  })
})
