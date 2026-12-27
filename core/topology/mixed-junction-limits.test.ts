import { describe, expect, it } from 'vitest'

import { rotatePoint } from '../geometry/point'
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

const HALF_TURN_DEGREES = 180

interface Junction {
  readonly arms: readonly Arm[]
  /** The corners of each arm at the origin, counterclockwise face first. */
  readonly corners: readonly (readonly Point[])[]
  /** The points of the one fill; absent where the junction has no fill. */
  readonly fill?: readonly Point[]
}

interface Rule extends Junction {
  readonly rule: string
}

/** A heading at which one face of a 114 mm wall runs through the inner corner of two 300 mm walls. */
const THROUGH_THE_INNER_CORNER =
  45 - (Math.asin(57 / (150 * Math.SQRT2)) * HALF_TURN_DEGREES) / Math.PI

/** 450 mm at 0 and 114 mm at 40 and 60 degrees, turned so that the fan order starts between. */
function sharedFaceTurnedBy(degrees: number): Junction {
  const angle = (degrees * Math.PI) / HALF_TURN_DEGREES
  const turned = (points: readonly Point[]) =>
    points.map((point) => rotatePoint(point, at(0, 0), angle))
  const shared = at(211, 251.5)
  return {
    arms: [
      [450, degrees],
      [114, 40 + degrees],
      [114, 60 + degrees],
    ],
    corners: [
      [at(0, 225), at(0, -225)],
      [shared, at(356.8, 225)],
      [at(64.1, 225), shared],
    ].map(turned),
    fill: turned([at(356.8, 225), shared, at(64.1, 225)]),
  }
}

const RULES: Rule[] = [
  {
    rule: 'ends the thinnest wall on the face of a middle one that joins the thickest first',
    arms: [
      [450, 85],
      [114, 135],
      [610, 315],
    ],
    corners: [
      [at(-242.4, -188.9), at(242.4, 188.9)],
      [at(-214.2, 133.6), at(-201.2, 281.8)],
      [at(242.4, 188.9), at(-242.4, -188.9)],
    ],
  },
  {
    rule: 'ends a face line on the side of the corner that it reaches first from its far end',
    arms: [
      [450, 315],
      [450, 45],
      [114, 230],
    ],
    corners: [
      [at(318.2, 0), at(-318.2, 0)],
      [at(-318.2, 0), at(318.2, 0)],
      [at(-104.7, -213.5), at(-185.6, -132.6)],
    ],
  },
  {
    rule: 'lets a wall join the corner when its face line only reaches the corner point',
    arms: [
      [300, 0],
      [300, 90],
      [114, THROUGH_THE_INNER_CORNER],
    ],
    corners: [
      [at(382.1, 150), at(-150, -150)],
      [at(-150, -150), at(150, 150)],
      [at(150, 150), at(382.1, 150)],
    ],
    fill: [at(382.1, 150), at(150, 150), at(-150, -150)],
  },
  {
    rule: 'does not end a partition on the face of a wall as thin as itself',
    arms: [
      [450, 45],
      [114, 180],
      [114, 330],
    ],
    corners: [
      [at(-261.2, 57), at(243.5, -74.7)],
      [at(-15.3, -57), at(-261.2, 57)],
      [at(243.5, -74.7), at(-15.3, -57)],
    ],
    fill: [at(243.5, -74.7), at(-261.2, 57), at(-15.3, -57)],
  },
  {
    rule: 'shares the point of two partitions on either side of the start of the fan order',
    ...sharedFaceTurnedBy(130),
  },
  {
    rule: 'shares no point where a free end is too short to reach it',
    arms: [
      [450, 0],
      [114, 40],
      [114, 60, 310],
    ],
    corners: [
      [at(0, 225), at(0, -225)],
      [at(179.5, 225), at(356.8, 225)],
      [at(64.1, 225), at(195.7, 225)],
    ],
  },
  {
    rule: 'keeps a short wall drawn that only a corner with one more wall would hold',
    arms: [
      [450, 265, 100],
      [200, 355, 500],
      [114, 25],
    ],
    corners: [
      [at(215.4, -119.2), at(-215.4, 119.2)],
      [at(-215.4, 119.2), at(215.4, -119.2)],
      [at(67.7, 94.5), at(294.8, 74.6)],
    ],
  },
  {
    rule: 'runs the fill from corner to corner where that step lies along a wall face',
    arms: [
      [114, 10],
      [200, 310],
      [200, 45],
      [450, 130],
    ],
    corners: [
      [at(242, 100.5), at(156, -30.4)],
      [at(156, -30.4), at(-76.6, -64.3)],
      [at(95.2, 236.6), at(242, 100.5)],
      [at(-172.4, -144.6), at(172.4, 144.6)],
    ],
    fill: [at(156, -30.4), at(242, 100.5), at(95.2, 236.6), at(172.4, 144.6), at(-76.6, -64.3)],
  },
  {
    rule: 'gives no fill where the core of a junction is a single point',
    arms: [
      [450, 60],
      [114, 225],
      [450, 75],
    ],
    corners: [
      [at(-194.9, 112.5), at(194.9, -112.5)],
      [at(40.3, -40.3), at(-40.3, 40.3)],
      [at(-217.3, 58.2), at(217.3, -58.2)],
    ],
  },
  {
    rule: 'keeps square ends at a slight bend where a third wall joins',
    arms: [
      [610, 180],
      [114, 15],
      [114, 90],
    ],
    corners: [
      [at(0, -305), at(-57, 305)],
      [at(57, 74.3), at(14.8, -55.1)],
      [at(-57, 305), at(57, 74.3)],
    ],
    fill: [at(57, 74.3), at(-57, 305), at(-23, -58.6), at(14.8, -55.1)],
  },
  {
    rule: 'keeps square ends past the miter limit where the walls do not bend slightly',
    arms: [
      [114, 0],
      [114, 10],
    ],
    corners: [
      [at(0, 57), at(0, -57)],
      [at(-9.9, 56.1), at(9.9, -56.1)],
    ],
  },
]

describe('a junction of walls of mixed thickness', () => {
  it.each(RULES)('$rule', ({ arms, corners, fill }) => {
    expect(snapped(junctionCorners(arms), corners)).toEqual(corners)
    if (fill === undefined) expect(drawArms(arms).fills).toEqual([])
    else expect(fillPoints(arms, fill)).toEqual([inPositionOrder(fill)])
  })
})
