import { describe, expect, it } from 'vitest'

import type { Point, Wall } from '../model/types'
import {
  at,
  drawingKeys,
  drawingOf,
  northSouthPiece,
  wallOf,
  type ExpectedDrawing,
} from './partition-end-test-support'

/** The piece of a wall on the x axis from its free end at `x` up to two junction corners. */
const endPiece = (x: number, half: number, corners: readonly Point[]): Point[] => [
  at(x, -half),
  at(x, half),
  ...corners,
]

/** The tee of a partition from the south into a wall with its free ends at `west` and `east`. */
function teeBetween(west: number, east: number, half: number): ExpectedDrawing {
  const [nearWest, nearEast, far] = [at(-57, -half), at(57, -half), at(0, half)]
  return {
    pieces: [
      endPiece(west, half, [nearWest, far]),
      endPiece(east, half, [nearEast, far]),
      northSouthPiece([-3000, -half]),
    ],
    fills: [[nearWest, nearEast, far]],
    points: 1,
  }
}

const pastTheCenterLine = (): Wall => wallOf('partition', [at(0, -3000), at(0, 100)])

const DEGREES_PER_HALF_TURN = 180

/** The point `along` mm from the origin at `degrees`, moved `left` mm to the left of that way. */
function inFrame(degrees: number, along: number, left = 0): Point {
  const angle = (degrees * Math.PI) / DEGREES_PER_HALF_TURN
  return at(
    along * Math.cos(angle) - left * Math.sin(angle),
    along * Math.sin(angle) + left * Math.cos(angle),
  )
}

/** The two corners of a square end at `along` mm on the way `degrees`. */
const squareEnd = (degrees: number, along: number, half: number): Point[] => [
  inFrame(degrees, along, half),
  inFrame(degrees, along, -half),
]

describe('a partition that ends inside a short thick wall', () => {
  it.each([
    { thickness: 300, west: -500, east: 500 },
    { thickness: 300, west: -400, east: 500 },
    { thickness: 610, west: -1000, east: 1000 },
  ])('draws a tee in a $thickness mm wall from $west to $east', ({ thickness, west, east }) => {
    const walls = [wallOf('short', [at(west, 0), at(east, 0)], thickness), pastTheCenterLine()]

    expect(drawingOf(walls)).toEqual(drawingKeys(teeBetween(west, east, thickness / 2)))
  })

  it.each([500, 4000])(
    'draws one junction for partitions from both sides of a 300 mm wall from -%s',
    (end) => {
      const walls = [
        wallOf('through', [at(-end, 0), at(end, 0)], 300),
        pastTheCenterLine(),
        wallOf('slant', [inFrame(60, 3000), inFrame(60, -80)]),
      ]
      const [nearWest, nearEast] = [at(-57, -150), at(57, -150)]
      const [farWest, farEast] = [at(12 * Math.sqrt(3), 150), at(88 * Math.sqrt(3), 150)]

      expect(drawingOf(walls)).toEqual(
        drawingKeys({
          pieces: [
            endPiece(-end, 150, [nearWest, farWest]),
            endPiece(end, 150, [nearEast, farEast]),
            northSouthPiece([-3000, -150]),
            [...squareEnd(60, 3000, 57), farWest, farEast],
          ],
          fills: [[nearWest, nearEast, farEast, farWest]],
          points: 2,
        }),
      )
    },
  )

  it('draws a tee where the short stretch is the middle one of three walls in line', () => {
    const joints = [-4000, -500, 500, 4000]
    const walls = [
      ...joints
        .slice(1)
        .map((x, index) =>
          wallOf(`stretch-${index}`, [at(joints[index] as number, 0), at(x, 0)], 610),
        ),
      pastTheCenterLine(),
    ]
    const tee = teeBetween(-500, 500, 305)
    const outer = [-4000, 4000].map((x) =>
      endPiece(x, 305, [at(Math.sign(x) * 500, -305), at(Math.sign(x) * 500, 305)]),
    )

    expect(drawingOf(walls)).toEqual(drawingKeys({ ...tee, pieces: [...tee.pieces, ...outer] }))
  })
})

describe('a slanted partition that crosses the far face near the free end of the wall', () => {
  it('shares the corner where its end meets that face, 114 mm into 300 mm', () => {
    const walls = [
      wallOf('through', [at(-4000, 0), at(200, 0)], 300),
      wallOf('partition', [at(-3000, -3000), at(130, 130)]),
    ]
    const [nearWest, nearEast] = [
      at(-150 - 57 * Math.SQRT2, -150),
      at(-150 + 57 * Math.SQRT2, -150),
    ]
    const [leaves, capMeetsFace] = [at(150 - 57 * Math.SQRT2, 150), at(110, 150)]

    expect(drawingOf(walls)).toEqual(
      drawingKeys({
        pieces: [
          endPiece(-4000, 150, [nearWest, leaves]),
          endPiece(200, 150, [nearEast, capMeetsFace]),
          [...squareEnd(45, -3000 * Math.SQRT2, 57), nearWest, nearEast],
          [...squareEnd(45, 130 * Math.SQRT2, 57), leaves, capMeetsFace],
        ],
        fills: [[nearWest, nearEast, capMeetsFace, leaves]],
        points: 0,
      }),
    )
  })

  it('shares that corner too where the partition is 300 mm and the wall 610 mm', () => {
    const walls = [
      wallOf('through', [at(-4000, 0), at(610, 0)], 610),
      wallOf('partition', [inFrame(30, -3000), inFrame(30, 386)], 300),
    ]
    const nearWest = at(-305 * Math.sqrt(3) - 300, -305)
    const nearEast = at(-305 * Math.sqrt(3) + 300, -305)
    const leaves = at(305 * Math.sqrt(3) - 300, 305)
    const capMeetsFace = at((386 - 305 / 2) / (Math.sqrt(3) / 2), 305)

    expect(drawingOf(walls)).toEqual(
      drawingKeys({
        pieces: [
          endPiece(-4000, 305, [nearWest, leaves]),
          endPiece(610, 305, [nearEast, capMeetsFace]),
          [...squareEnd(30, -3000, 150), nearWest, nearEast],
          [...squareEnd(30, 386, 150), leaves, capMeetsFace],
        ],
        fills: [[nearWest, nearEast, capMeetsFace, leaves]],
        points: 0,
      }),
    )
  })

  it('shares that corner too where the partition comes from the other side', () => {
    const walls = [
      wallOf('through', [at(-200, 0), at(4000, 0)], 300),
      wallOf('partition', [at(3000, -3000), at(-130, 130)]),
    ]
    const [nearWest, nearEast] = [at(150 - 57 * Math.SQRT2, -150), at(150 + 57 * Math.SQRT2, -150)]
    const [capMeetsFace, leaves] = [at(-110, 150), at(-150 + 57 * Math.SQRT2, 150)]

    expect(drawingOf(walls)).toEqual(
      drawingKeys({
        pieces: [
          endPiece(-200, 150, [nearWest, capMeetsFace]),
          endPiece(4000, 150, [nearEast, leaves]),
          [...squareEnd(135, -3000 * Math.SQRT2, 57), nearWest, nearEast],
          [...squareEnd(135, 130 * Math.SQRT2, 57), leaves, capMeetsFace],
        ],
        fills: [[nearWest, nearEast, leaves, capMeetsFace]],
        points: 0,
      }),
    )
  })
})
