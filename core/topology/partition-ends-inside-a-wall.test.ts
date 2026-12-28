import { describe, expect, it } from 'vitest'

import { moveWallEndpoint } from '../commands/handlers/wall-commands'
import { projectDispatcher } from '../commands/testing/sample-results'
import { polygonArea } from '../geometry/polygon'
import { isPointFootprint } from '../index'
import { createEmptyProject, createFloor } from '../model/factories'
import type { Point, Wall } from '../model/types'
import {
  at,
  deriveDrawing,
  drawingKeys,
  drawingOf,
  eastPiece,
  northSouthPiece,
  outlineOf,
  partitionEndingAt,
  TEE_DRAWING,
  THROUGH_MM,
  throughWall,
  wallOf,
  westPiece,
  type ExpectedDrawing,
} from './partition-end-test-support'
import { deriveRooms } from './rooms'

/** A partition that passes the far face by the given end, so that it still cuts it. */
const crossDrawing = (end: number): ExpectedDrawing => ({
  pieces: [
    westPiece(at(-57, -150), at(-57, 150)),
    eastPiece(at(57, -150), at(57, 150)),
    northSouthPiece([-3000, -150]),
    northSouthPiece([150, end]),
  ],
  fills: [[at(-57, -150), at(57, -150), at(57, 150), at(-57, 150)]],
  points: 0,
})

describe('a partition that ends inside a wall', () => {
  it('draws a tee when it ends on the center line', () => {
    const walls = partitionEndingAt(at(0, 0))

    expect(drawingOf(walls)).toEqual(drawingKeys(TEE_DRAWING))
    for (const footprint of deriveDrawing(walls).footprints) {
      expect(polygonArea(outlineOf(footprint))).toBeLessThan(0)
    }
  })

  it.each([20, 100, 150])('draws the same tee when it ends %s mm past the center line', (end) => {
    const walls = partitionEndingAt(at(0, end))

    expect(drawingOf(walls)).toEqual(drawingKeys({ ...TEE_DRAWING, points: 1 }))
  })

  it('gives the buried end a footprint of the one point where it is buried', () => {
    const { footprints, fills } = deriveDrawing(partitionEndingAt(at(0, 100)))

    const buried = footprints.filter((footprint) => isPointFootprint(footprint))

    expect(buried.map(outlineOf)).toEqual([[at(0, 0), at(0, 0), at(0, 0), at(0, 0)]])
    expect(fills.map((fill) => fill.edgeIndexes)).toEqual([[0, 1, 2, 3]])
  })

  it.each([170, 600])('still cuts the far face when it ends %s mm past the center line', (end) => {
    expect(drawingOf(partitionEndingAt(at(0, end)))).toEqual(drawingKeys(crossDrawing(end)))
  })

  it('is drawn as it is when it stops short of the center line', () => {
    const through = [at(-4000, -150), at(-4000, 150), at(4000, -150), at(4000, 150)]

    expect(drawingOf(partitionEndingAt(at(0, -100)))).toEqual(
      drawingKeys({ pieces: [through, northSouthPiece([-3000, -100])], fills: [], points: 0 }),
    )
  })
})

/** Where the sides of a partition at 45 degrees cross the near face of the wall. */
const SLANT_WEST = at(-150 - 57 * Math.SQRT2, -150)
const SLANT_EAST = at(-150 + 57 * Math.SQRT2, -150)
const SLANT_START = at(-3000, -3000)
const ACROSS = 57 / Math.SQRT2

/** The two corners of a square end of the slanted partition at (value, value). */
const slantEnd = (value: number): [Point, Point] => [
  at(value - ACROSS, value + ACROSS),
  at(value + ACROSS, value - ACROSS),
]

const slanted = (end: number): Wall[] => partitionEndingAt(at(end, end), SLANT_START)

describe('a slanted partition that ends inside a wall', () => {
  const tee: ExpectedDrawing = {
    pieces: [
      westPiece(SLANT_WEST, at(0, 150)),
      eastPiece(SLANT_EAST, at(0, 150)),
      [...slantEnd(-3000), SLANT_WEST, SLANT_EAST],
    ],
    fills: [[SLANT_WEST, SLANT_EAST, at(0, 150)]],
    points: 0,
  }

  it.each([
    { end: 0, points: 0 },
    { end: 60, points: 1 },
  ])('leaves the far face whole when it ends at ($end, $end)', ({ end, points }) => {
    expect(drawingOf(slanted(end))).toEqual(drawingKeys({ ...tee, points }))
  })

  it('cuts the far face only where it passes it, when its end lies across that face', () => {
    const leaves = at(150 - 57 * Math.SQRT2, 150)
    const capMeetsFace = at(110, 150)

    expect(drawingOf(slanted(130))).toEqual(
      drawingKeys({
        pieces: [
          westPiece(SLANT_WEST, leaves),
          eastPiece(SLANT_EAST, capMeetsFace),
          [...slantEnd(-3000), SLANT_WEST, SLANT_EAST],
          [...slantEnd(130), leaves, capMeetsFace],
        ],
        fills: [[SLANT_WEST, SLANT_EAST, capMeetsFace, leaves]],
        points: 0,
      }),
    )
  })
})

const eastward = wallOf('east', [at(0, 0), at(3000, 0)])
const northward = wallOf('north', [at(0, 0), at(0, 3000)])

describe('wall ends that run past a junction', () => {
  it.each([
    { thickness: 114, length: 3000, west: 40, south: 40 },
    { thickness: 114, length: 3000, west: 40, south: 30 },
    { thickness: 114, length: 3000, west: 30, south: 40 },
    { thickness: 300, length: 500, west: 100, south: 140 },
  ])(
    'leave a plain corner where $thickness mm walls run $west mm and $south mm past each other',
    ({ thickness, length, west, south }) => {
      const walls = [
        wallOf('east', [at(-west, 0), at(length, 0)], thickness),
        wallOf('north', [at(0, -south), at(0, length)], thickness),
      ]
      const half = thickness / 2
      const corner = [at(half, half), at(-half, -half)]

      expect(drawingOf(walls)).toEqual(
        drawingKeys({
          pieces: [
            [...corner, at(length, half), at(length, -half)],
            [...corner, at(half, length), at(-half, length)],
          ],
          fills: [],
          points: 2,
        }),
      )
    },
  )

  it('leave the short piece undrawn where a wall of two pieces bends inside another wall', () => {
    const walls = [
      throughWall(),
      wallOf('short', [at(0, 0), at(0, 100)]),
      wallOf('long', [at(0, 100), at(1000, 3000)]),
    ]

    expect(drawingOf(walls).points).toBe(1)
  })

  it('are drawn where a short wall meets a corner from outside and passes its faces', () => {
    const spur = 100 / Math.SQRT2
    const walls = [eastward, northward, wallOf('spur', [at(0, 0), at(-spur, -spur)])]

    expect(drawingOf(walls).points).toBe(0)
  })
})

/** Rooms on both sides of a 300 mm wall, with a partition that ends on its center line. */
function twoRoomsAndAPartition(): Wall[] {
  const corners = [at(-4000, -3000), at(4000, -3000), at(4000, 3000), at(-4000, 3000)]
  return [
    ...corners.map((start, index) =>
      wallOf(`side-${index}`, [start, corners[(index + 1) % 4] as Point], THROUGH_MM),
    ),
    ...partitionEndingAt(at(0, 0)),
  ]
}

const roomOutlines = (walls: readonly Wall[]) =>
  deriveRooms(walls).map(({ outerPolygon, clearPolygon }) => ({ outerPolygon, clearPolygon }))

describe('the rooms beside a wall that a partition is dragged into', () => {
  it('keep their outlines', () => {
    const walls = twoRoomsAndAPartition()
    const project = createEmptyProject({
      name: 'House',
      units: 'metric',
      appVersion: '0.0.0',
      period: 'victorian',
    })
    project.floors = [createFloor('Ground', { id: 'g', walls })]

    projectDispatcher(project).dispatch(moveWallEndpoint('g', 'partition', 'end', at(0, 100)))

    const moved = project.floors[0]?.walls ?? []
    expect(moved.find((wall) => wall.id === 'partition')?.end).toEqual(at(0, 100))
    expect(roomOutlines(moved)).toEqual(roomOutlines(walls))
  })
})
