import { describe, expect, it } from 'vitest'

import type { Point } from '../model/types'
import { type Arm, drawArms, junctionCorners, snapped } from './mixed-junction-test-support'
import { at } from './partition-end-test-support'

function expectCorners(arms: readonly Arm[], corners: Point[][]): void {
  expect(snapped(junctionCorners(arms), corners)).toEqual(corners)
}

describe('junctions that keep the drawing they have', () => {
  it('keeps the plain T of two 300 mm walls and a partition, with its fill', () => {
    const arms: Arm[] = [
      [300, 0],
      [300, 180],
      [114, 90],
    ]
    const [east, west, apex] = [at(57, 150), at(-57, 150), at(0, -150)]

    expectCorners(arms, [
      [east, apex],
      [apex, west],
      [west, east],
    ])
    expect(drawArms(arms).fills.map((fill) => fill.polygon.length)).toEqual([3])
  })

  it('keeps the corners of three walls of one thickness', () => {
    const [north, west, south] = [at(83.9, 100), at(-108.5, 39.5), at(36.4, -100)]

    expectCorners(
      [
        [200, 0],
        [200, 100],
        [200, 220],
      ],
      [
        [north, south],
        [west, north],
        [south, west],
      ],
    )
  })
})

describe('a partition too short to reach the face of a thick end', () => {
  it('keeps both of its ends square beside a long one that ends on the face', () => {
    expectCorners(
      [
        [450, 0],
        [114, 45, 100],
        [114, 20],
      ],
      [
        [at(0, 225), at(0, -225)],
        [at(-40.3, 40.3), at(40.3, -40.3)],
        [at(451.5, 225), at(784.8, 225)],
      ],
    )
  })
})

describe('the fill of a junction where a wall ends on a face', () => {
  it.each<{ arms: Arm[] }>([
    {
      arms: [
        [450, 0],
        [114, 40],
        [114, 60],
      ],
    },
    {
      arms: [
        [114, 225],
        [300, 0],
        [300, 90],
        [300, 180],
      ],
    },
  ])('lists every edge at the junction, ascending: %o', ({ arms }) => {
    const { fills } = drawArms(arms)
    const everyEdge = arms.map((_, index) => index)

    expect(fills.length).toBeGreaterThan(0)
    for (const fill of fills) expect(fill.edgeIndexes).toEqual(everyEdge)
  })
})
