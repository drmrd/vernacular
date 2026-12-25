import { describe, expect, it } from 'vitest'

import type { Point, Wall } from '../model/types'
import {
  at,
  drawingKeys,
  drawingOf,
  eastPiece,
  northSouthPiece,
  partitionEndingAt,
  throughWall,
  turned,
  wallOf,
  westPiece,
  type ExpectedDrawing,
} from './partition-end-test-support'

describe('two partitions that reach into one wall from opposite sides', () => {
  it('cut only their own face each when they stand apart', () => {
    const walls = [
      throughWall(),
      wallOf('south', [at(-1000, -3000), at(-1000, 50)]),
      wallOf('north', [at(1000, 3000), at(1000, -50)]),
    ]
    const middle = [at(-943, -150), at(-1000, 150), at(1000, -150), at(943, 150)]

    expect(drawingOf(walls)).toEqual(
      drawingKeys({
        pieces: [
          westPiece(at(-1057, -150), at(-1000, 150)),
          middle,
          eastPiece(at(1000, -150), at(1057, 150)),
          northSouthPiece([-3000, -150], { x: -1000 }),
          northSouthPiece([150, 3000], { x: 1000 }),
        ],
        fills: [
          [at(-1057, -150), at(-943, -150), at(-1000, 150)],
          [at(943, 150), at(1057, 150), at(1000, -150)],
        ],
        points: 2,
      }),
    )
  })
})

/** The plain cross that two partitions in line draw, the northern one `north` mm thick. */
function cross(north: number): ExpectedDrawing {
  const [west, east] = [at(-north / 2, 150), at(north / 2, 150)]
  return {
    pieces: [
      westPiece(at(-57, -150), west),
      eastPiece(at(57, -150), east),
      northSouthPiece([-3000, -150]),
      northSouthPiece([150, 3000], { thickness: north }),
    ],
    fills: [[at(-57, -150), at(57, -150), east, west]],
    points: 2,
  }
}

interface Redrawing {
  readonly name: string
  readonly reversed?: string
  readonly backwards?: boolean
  readonly degrees?: number
}

const REDRAWINGS: Redrawing[] = [
  { name: 'as drawn' },
  { name: 'with the southern one drawn the other way', reversed: 'south' },
  { name: 'with the northern one drawn the other way', reversed: 'north' },
  { name: 'with the walls in another order', backwards: true },
  { name: 'turned by 37 degrees', degrees: 37 },
]

function redraw(walls: readonly Wall[], { reversed, backwards, degrees = 0 }: Redrawing): Wall[] {
  const drawn = walls.map((wall) =>
    wall.id === reversed ? { ...wall, start: wall.end, end: wall.start } : wall,
  )
  return turned(degrees).walls(backwards ? drawn.reverse() : drawn)
}

describe.each([114, 200])('two partitions in line, the northern one %s mm thick', (north) => {
  it.each(REDRAWINGS)('draw a plain cross $name', (redrawing) => {
    const walls = [
      throughWall(),
      wallOf('south', [at(0, -3000), at(0, 50)]),
      wallOf('north', [at(0, 3000), at(0, -50)], north),
    ]
    const { pieces, fills, points } = cross(north)
    const { shapes } = turned(redrawing.degrees ?? 0)

    expect(drawingOf(redraw(walls, redrawing))).toEqual(
      drawingKeys({ pieces: shapes(pieces), fills: shapes(fills), points }),
    )
  })
})

/** What one partition from the north that ends on the center line draws. */
const NORTH_TEE: ExpectedDrawing = {
  pieces: [
    westPiece(at(0, -150), at(-57, 150)),
    eastPiece(at(0, -150), at(57, 150)),
    northSouthPiece([150, 3000]),
  ],
  fills: [[at(57, 150), at(-57, 150), at(0, -150)]],
  points: 0,
}

/** One partition from the origin northward, drawn as walls that meet at each y of `joints`. */
function inPieces(joints: readonly number[]): Wall[] {
  const stops: Point[] = [0, ...joints, 3000].map((y) => at(0, y))
  return [
    throughWall(),
    ...stops.slice(1).map((end, index) => wallOf(`piece-${index}`, [stops[index] as Point, end])),
  ]
}

describe('one partition drawn as walls that meet inside another wall', () => {
  it('draws a tee when it is one wall', () => {
    const [through] = partitionEndingAt(at(0, 0))

    expect(drawingOf([through as Wall, wallOf('whole', [at(0, 0), at(0, 3000)])])).toEqual(
      drawingKeys(NORTH_TEE),
    )
  })

  it.each([{ joints: [100] }, { joints: [60, 120] }])(
    'draws the same tee with joints at $joints',
    ({ joints }) => {
      expect(drawingOf(inPieces(joints))).toEqual(
        drawingKeys({ ...NORTH_TEE, points: joints.length }),
      )
    },
  )
})
