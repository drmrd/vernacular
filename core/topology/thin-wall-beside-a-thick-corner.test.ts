import { describe, expect, it } from 'vitest'

import { rotatePoint } from '../geometry/point'
import { pointInPolygon } from '../geometry/polygon'
import type { Point } from '../model/types'
import {
  type Arm,
  areaCoveredTwice,
  drawArms,
  fillPoints,
  inPositionOrder,
  junctionCorners,
  snapped,
} from './mixed-junction-test-support'
import { at } from './partition-end-test-support'
import { uncoveredArea } from './wall-cover-test-support'
import { isPointFootprint } from './wall-footprint'

const ORIGIN = at(0, 0)
const WHOLE_BELOW_MM2 = 1
const THIN = 114

interface Junction {
  readonly arms: readonly Arm[]
  /** The corners of each arm at the origin, counterclockwise face first. */
  readonly corners: readonly (readonly Point[])[]
}

/**
 * Two walls of `thick` mm at 0 and at `second` degrees, which is 90 or 270, and a thinner wall
 * that goes on past their corner at 180; then all of it turned by `turn` degrees.
 */
function goingOnPastACorner({ thick = 300, thin = THIN, second = 90, turn = 0 }): Junction {
  const half = thick / 2
  const side = second === 90 ? 1 : -1
  const run = [at(side * half, half), at(-side * half, -half)]
  const corners = [run, [...run].reverse(), [at(-half, -thin / 2), at(-half, thin / 2)]]
  const angle = (turn * Math.PI) / 180
  return {
    arms: [
      [thick, turn],
      [thick, second + turn],
      [thin, 180 + turn],
    ],
    corners: corners.map((pair) => pair.map((point) => rotatePoint(point, ORIGIN, angle))),
  }
}

function uncoveredBy(arms: readonly Arm[]): number {
  const { walls, rings } = drawArms(arms)
  return uncoveredArea(walls, rings)
}

function expectCorners({ arms, corners }: Junction): void {
  expect(snapped(junctionCorners(arms), corners)).toEqual(corners)
}

describe('a thin wall that goes on past the corner of two thick walls', () => {
  it.each([
    { thick: 300, thin: 114 },
    { thick: 200, thin: 114 },
    { thick: 300, thin: 150 },
    { thick: 450, thin: 114 },
    { thick: 300, thin: 114, second: 270 },
    { thick: 300, thin: 114, turn: 17 },
  ])(
    'ends on the face of the thick wall and leaves the corner whole: %o',
    (shape: Parameters<typeof goingOnPastACorner>[0]) => {
      const junction = goingOnPastACorner(shape)

      expectCorners(junction)
      expect(drawArms(junction.arms).fills).toEqual([])
      expect(uncoveredBy(junction.arms)).toBeLessThan(WHOLE_BELOW_MM2)
    },
  )

  it('ends on the face at a slant, 20 degrees off the line of the other wall', () => {
    const arms: Arm[] = [
      [300, 0],
      [300, 90],
      [THIN, 160],
    ]

    expectCorners({
      arms,
      corners: [
        [at(150, 150), at(-150, -150)],
        [at(-150, -150), at(150, 150)],
        [at(-150, -6.1), at(-150, 115.3)],
      ],
    })
    expect(uncoveredBy(arms)).toBeLessThan(WHOLE_BELOW_MM2)
  })

  it('takes nothing from the corner of two 330 mm walls', () => {
    const { rings } = drawArms([
      [330, 0],
      [330, 90],
      [THIN, 180],
    ])

    expect(rings.some((ring) => pointInPolygon(at(-100, -100), ring))).toBe(true)
  })
})

/** The square end of a 450 mm wall that leaves the origin at 0 degrees. */
const SQUARE_450 = [at(0, 225), at(0, -225)]
/** Where a 114 mm wall at 45 degrees ends on the upper face of that wall. */
const ON_FACE_AT_45 = [at(144.4, 225), at(305.6, 225)]

describe('partitions that leave a thick end from inside', () => {
  it.each<Junction>([
    {
      arms: [
        [450, 0],
        [THIN, 45],
        [THIN, 20],
      ],
      corners: [SQUARE_450, ON_FACE_AT_45, [at(451.5, 225), at(784.8, 225)]],
    },
    {
      arms: [
        [450, 0],
        [THIN, 70],
        [THIN, 35],
      ],
      corners: [SQUARE_450, [at(21.2, 225), at(142.6, 225)], [at(222, 225), at(420.7, 225)]],
    },
  ])('end on its face, at $arms.1.1 and $arms.2.1 degrees', (junction) => {
    expectCorners(junction)

    const westmost = Math.min(
      ...drawArms(junction.arms)
        .rings.flat()
        .map(({ x }) => x),
    )
    expect(westmost).toBeGreaterThanOrEqual(-1)
  })
})

describe('a partition inside a thick end and a second one outside', () => {
  it.each<Junction>([
    {
      arms: [
        [450, 0],
        [THIN, 45],
        [THIN, 180],
      ],
      corners: [SQUARE_450, ON_FACE_AT_45, [at(0, -57), at(0, 57)]],
    },
    {
      arms: [
        [450, 0],
        [THIN, 45],
        [THIN, 270],
      ],
      corners: [[at(-57, 225), at(57, -225)], ON_FACE_AT_45, [at(57, -225), at(-57, 225)]],
    },
  ])('leaves the inner one on the face, the outer one at $arms.2.1 degrees', (junction) => {
    expectCorners(junction)
  })
})

describe('a wall that is buried at a sharp corner', () => {
  it('leaves the corner as two walls make it and draws as a point', () => {
    const arms: Arm[] = [
      [450, 0],
      [THIN, 45],
      [50, 20, 40],
    ]
    const corners = [SQUARE_450, ON_FACE_AT_45]

    expect(snapped(junctionCorners(arms).slice(0, 2), corners)).toEqual(corners)
    expect(isPointFootprint(drawArms(arms).footprintOf(2))).toBe(true)
  })
})

describe('two partitions whose ends overlap on the face of a thick end', () => {
  const arms: Arm[] = [
    [450, 0],
    [THIN, 40],
    [THIN, 60],
  ]
  const shared = at(211, 251.5)
  const onFace = [at(356.8, 225), shared, at(64.1, 225)]

  it('share the point where their near faces cross, with the triangle below it filled', () => {
    expectCorners({
      arms,
      corners: [SQUARE_450, [shared, at(356.8, 225)], [at(64.1, 225), shared]],
    })

    const byX = (points: Point[]) => [...points].sort((p, q) => p.x - q.x)
    const triangles = drawArms(arms).fills.map((fill) => byX(fill.polygon))
    expect(snapped(triangles, [byX(onFace)])).toContainEqual(byX(onFace))
    expect(areaCoveredTwice(drawArms(arms).rings)).toBeLessThan(WHOLE_BELOW_MM2)
  })
})

describe('three partitions in a row that overlap on one face of a thick end', () => {
  const arms: Arm[] = [
    [610, 0],
    [610, 90],
    [THIN, 165],
    [THIN, 180],
    [THIN, 195],
  ]
  const onFace = [at(-305, 140.7), at(-433, 57), at(-433, -57), at(-305, -140.7)]

  it('share a point with each neighbor, and one fill closes the whole row to the face', () => {
    expectCorners({
      arms,
      corners: [
        [at(305, 305), at(-305, -305)],
        [at(-305, -305), at(305, 305)],
        [at(-433, 57), at(-305, 140.7)],
        [at(-433, -57), at(-433, 57)],
        [at(-305, -140.7), at(-433, -57)],
      ],
    })
    expect(fillPoints(arms, onFace)).toEqual([inPositionOrder(onFace)])
    expect(uncoveredBy(arms)).toBeLessThan(WHOLE_BELOW_MM2)
  })
})

describe('a partition across the outer corner point of two thick walls', () => {
  it('ends on both of their faces and leaves the corner whole', () => {
    const arms: Arm[] = [
      [450, 0],
      [450, 90],
      [THIN, 225],
    ]

    expectCorners({
      arms,
      corners: [
        [at(225, 225), at(-225, -225)],
        [at(-225, -225), at(225, 225)],
        [at(-144.4, -225), at(-225, -144.4)],
      ],
    })
    expect(uncoveredBy(arms)).toBeLessThan(WHOLE_BELOW_MM2)
  })
})
