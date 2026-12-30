import { describe, expect, it } from 'vitest'

import type { Point } from '../model/types'
import {
  type Arm,
  drawArms,
  fillPoints,
  inPositionOrder,
  junctionCorners,
  snapped,
} from './mixed-junction-test-support'
import { at } from './partition-end-test-support'
import { uncoveredArea } from './wall-cover-test-support'

const WHOLE_BELOW_MM2 = 1

function uncoveredBy(arms: readonly Arm[]): number {
  const { walls, rings } = drawArms(arms)
  return uncoveredArea(walls, rings)
}

describe('two thinner walls on different faces of a thick corner', () => {
  it.each<{ arms: Arm[]; corners: Point[][] }>([
    {
      arms: [
        [450, 0],
        [450, 90],
        [200, 135],
        [114, 320],
      ],
      corners: [
        [at(225, 225), at(-225, -225)],
        [at(-225, -225), at(225, 225)],
        [at(-225, 83.6), at(-225, 366.4)],
        [at(356.8, -225), at(179.5, -225)],
      ],
    },
    {
      arms: [
        [450, 0],
        [450, 90],
        [114, 130],
        [200, 315],
      ],
      corners: [
        [at(225, 225), at(-225, -225)],
        [at(-225, -225), at(225, 225)],
        [at(-225, 179.5), at(-225, 356.8)],
        [at(366.4, -225), at(83.6, -225)],
      ],
    },
  ])(
    'share no point: each ends on its own face, at $arms.2.1 and $arms.3.1 degrees',
    ({ arms, corners }) => {
      expect(snapped(junctionCorners(arms), corners)).toEqual(corners)
      expect(drawArms(arms).fills).toEqual([])
      expect(uncoveredBy(arms)).toBeLessThan(WHOLE_BELOW_MM2)
    },
  )
})

describe('a thin wall close beside a thicker one that ends on the same face', () => {
  it.each<{ arms: Arm[]; fill: Point[] }>([
    {
      arms: [
        [610, 0],
        [610, 90],
        [90, 170],
        [450, 185],
      ],
      fill: [at(-305, 199.2), at(-1029.3, 135.8), at(-305, -252.5)],
    },
    {
      arms: [
        [610, 90],
        [610, 0],
        [90, 280],
        [450, 265],
      ],
      fill: [at(199.2, -305), at(135.8, -1029.3), at(-252.5, -305)],
    },
  ])(
    'is filled from the outermost face corners to the shared point, at $arms.2.1 degrees',
    ({ arms, fill }) => {
      expect(fillPoints(arms, fill)).toEqual([inPositionOrder(fill)])
      expect(uncoveredBy(arms)).toBeLessThan(WHOLE_BELOW_MM2)
    },
  )

  it.each<{ arms: Arm[] }>([
    {
      arms: [
        [610, 0],
        [610, 90],
        [114, 190],
        [300, 200],
      ],
    },
    {
      arms: [
        [610, 90],
        [610, 0],
        [114, 260],
        [300, 250],
      ],
    },
  ])('leaves the thicker one whole where its end holds that corner: %o', ({ arms }) => {
    expect(uncoveredBy(arms)).toBeLessThan(WHOLE_BELOW_MM2)
  })
})

describe('a thin wall that leaves from inside the thicker wall beside it', () => {
  it.each<{ arms: Arm[]; corners: Point[][]; fill: Point[] }>([
    {
      arms: [
        [610, 0],
        [610, 90],
        [450, 185],
        [90, 200],
        [150, 220],
      ],
      corners: [
        [at(305, 305), at(-305, -305)],
        [at(-305, -305), at(305, 305)],
        [at(-430.8, -263.5), at(-305, 199.2)],
        [at(-643.7, -282.2), at(-990.1, -312.5)],
        [at(-246.8, -305), at(-430.8, -263.5)],
      ],
      fill: [at(-305, 199.2), at(-430.8, -263.5), at(-246.8, -305)],
    },
    {
      arms: [
        [610, 90],
        [610, 0],
        [450, 265],
        [90, 250],
        [150, 230],
      ],
      corners: [
        [at(-305, -305), at(305, 305)],
        [at(305, 305), at(-305, -305)],
        [at(199.2, -305), at(-263.5, -430.8)],
        [at(-312.5, -990.1), at(-282.2, -643.7)],
        [at(-263.5, -430.8), at(-305, -246.8)],
      ],
      fill: [at(199.2, -305), at(-263.5, -430.8), at(-305, -246.8)],
    },
  ])(
    'ends on the face of that wall, which stays whole, at $arms.3.1 degrees',
    ({ arms, corners, fill }) => {
      expect(snapped(junctionCorners(arms), corners)).toEqual(corners)
      expect(fillPoints(arms, fill)).toEqual([inPositionOrder(fill)])
      expect(uncoveredBy(arms)).toBeLessThan(WHOLE_BELOW_MM2)
    },
  )

  it('ends both on a face where a second wall leaves from inside the thicker one too', () => {
    const arms: Arm[] = [
      [610, 0],
      [610, 90],
      [300, 170],
      [90, 185],
      [90, 200],
      [450, 210],
    ]
    const corners = [
      [at(305, 305), at(-305, -305)],
      [at(-305, -305), at(305, 305)],
      [at(-546.8, -55.9), at(-305, 206.1)],
      [at(-406.1, -80.7), at(-748.6, -20.3)],
      [at(-1442, -572.7), at(-993.2, -313.6)],
      [at(-78.3, -305), at(-546.8, -55.9)],
    ]
    const fill = [at(-305, 206.1), at(-546.8, -55.9), at(-78.3, -305)]

    expect(snapped(junctionCorners(arms), corners)).toEqual(corners)
    expect(fillPoints(arms, fill)).toEqual([inPositionOrder(fill)])
    expect(uncoveredBy(arms)).toBeLessThan(WHOLE_BELOW_MM2)
  })
})

describe('a thin wall between two thinner ones that lies inside neither', () => {
  it.each<{ arms: Arm[]; corners: Point[][]; fill: Point[] }>([
    {
      arms: [
        [610, 0],
        [610, 90],
        [114, 140],
        [300, 160],
        [90, 170],
      ],
      corners: [
        [at(305, 305), at(-305, -305)],
        [at(-305, -305), at(305, 305)],
        [at(-492.6, 338.9), at(-305, 330.3)],
        [at(-1094.2, 238.6), at(-492.6, 338.9)],
        [at(-305, 8.1), at(-1094.2, 238.6)],
      ],
      fill: [at(-305, 330.3), at(-492.6, 338.9), at(-1094.2, 238.6), at(-305, -48.6)],
    },
    {
      arms: [
        [610, 90],
        [610, 0],
        [114, 310],
        [300, 290],
        [90, 280],
      ],
      corners: [
        [at(-305, -305), at(305, 305)],
        [at(305, 305), at(-305, -305)],
        [at(330.3, -305), at(338.9, -492.6)],
        [at(338.9, -492.6), at(238.6, -1094.2)],
        [at(238.6, -1094.2), at(8.1, -305)],
      ],
      fill: [at(330.3, -305), at(338.9, -492.6), at(238.6, -1094.2), at(-48.6, -305)],
    },
  ])('shares a point with each of them, at $arms.3.1 degrees', ({ arms, corners, fill }) => {
    expect(snapped(junctionCorners(arms), corners)).toEqual(corners)
    expect(fillPoints(arms, fill)).toEqual([inPositionOrder(fill)])
    expect(uncoveredBy(arms)).toBeLessThan(WHOLE_BELOW_MM2)
  })
})

describe('a thin wall past the face line of its neighbor but behind the end of that wall', () => {
  it.each<{ arms: Arm[]; corners: Point[][]; fill: Point[] }>([
    {
      arms: [
        [500, 0],
        [500, 105],
        [450, 130],
        [450, 230],
        [150, 290],
      ],
      corners: [
        [at(191.8, 250), at(-191.8, -250)],
        [at(-191.8, -250), at(191.8, 250)],
        [at(-293.7, 0), at(-518, 967.4)],
        [at(33.2, -310.5), at(-293.7, 0)],
        [at(170.8, -250), at(33.2, -310.5)],
      ],
      fill: [at(-518, 967.4), at(-293.7, 0), at(33.2, -310.5), at(170.8, -250)],
    },
    {
      arms: [
        [500, 90],
        [500, 345],
        [450, 320],
        [450, 220],
        [150, 160],
      ],
      corners: [
        [at(-250, -191.8), at(250, 191.8)],
        [at(250, 191.8), at(-250, -191.8)],
        [at(967.4, -518), at(0, -293.7)],
        [at(0, -293.7), at(-310.5, 33.2)],
        [at(-310.5, 33.2), at(-250, 170.8)],
      ],
      fill: [at(967.4, -518), at(0, -293.7), at(-310.5, 33.2), at(-250, 170.8)],
    },
  ])(
    'stays in the corner and leaves no ground bare, at $arms.3.1 degrees',
    ({ arms, corners, fill }) => {
      expect(snapped(junctionCorners(arms), corners)).toEqual(corners)
      expect(fillPoints(arms, fill)).toEqual([inPositionOrder(fill)])
      expect(uncoveredBy(arms)).toBeLessThan(WHOLE_BELOW_MM2)
    },
  )
})
