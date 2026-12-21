import { describe, expect, it } from 'vitest'
import type { Point } from '../model/types'
import type { Porch } from '../model/porch'
import {
  teePorch,
  threeSidedPorch,
  wrapAroundPorch,
} from '../porch/porch-inside-corner-samples-test-support'
import { fourSidedPorchWithGap } from '../porch/porch-straight-eave-samples-test-support'
import { roofOfAlonePorch } from './porch-roof-node-test-support'

const NEAR_MM = 1

type Board = { from: Point; to: Point; edgeId: string }

function near(a: Point, b: Point): boolean {
  return Math.abs(a.x - b.x) <= NEAR_MM && Math.abs(a.y - b.y) <= NEAR_MM
}

function crossOf(a: Point, b: Point, c: Point): number {
  return (b.x - a.x) * (c.y - a.y) - (b.y - a.y) * (c.x - a.x)
}

/** The fascias that meet end to end on one straight line at one height, as pairs of edge ids. */
function boardsMeetingOnOneLine(
  fascias: readonly { from: Point; to: Point; edgeId: string; top: number; bottom: number }[],
): string[] {
  const joints: string[] = []
  fascias.forEach((one, index) => {
    for (const other of fascias.slice(index + 1)) {
      const sameHeight =
        Math.abs(one.top - other.top) <= NEAR_MM && Math.abs(one.bottom - other.bottom) <= NEAR_MM
      const meet = [one.from, one.to].some((a) => [other.from, other.to].some((b) => near(a, b)))
      const straight =
        Math.abs(crossOf(one.from, one.to, other.from)) <= NEAR_MM * 1000 &&
        Math.abs(crossOf(one.from, one.to, other.to)) <= NEAR_MM * 1000
      if (sameHeight && meet && straight) joints.push(`${one.edgeId} and ${other.edgeId}`)
    }
  })
  return joints
}

function runsBetween(board: Board, one: [number, number], other: [number, number]): boolean {
  const at = (point: Point, corner: [number, number]) => near(point, { x: corner[0], y: corner[1] })
  return (
    (at(board.from, one) && at(board.to, other)) || (at(board.from, other) && at(board.to, one))
  )
}

interface StraightEave {
  name: string
  porch: () => Porch
  edgeId: string
  ends: [[number, number], [number, number]]
}

/** The roof of the samples: the overhang is 300, so the boards stand 300 out from the deck edges. */
const STRAIGHT_EAVES: StraightEave[] = [
  {
    name: 'the west side of the wrap-around porch, an L',
    porch: wrapAroundPorch,
    edgeId: 'west',
    ends: [
      [-2300, -2300],
      [-2300, 6300],
    ],
  },
  {
    name: 'the west side of the porch around three sides, a U',
    porch: threeSidedPorch,
    edgeId: 'west',
    ends: [
      [-2300, -2300],
      [-2300, 6300],
    ],
  },
  {
    name: 'the east side of the porch around three sides, a U',
    porch: threeSidedPorch,
    edgeId: 'east',
    ends: [
      [12300, -2300],
      [12300, 6300],
    ],
  },
  {
    name: 'the front of the T, which runs past the side arm',
    porch: () => teePorch(8000),
    edgeId: 'front',
    ends: [
      [-300, -2300],
      [8300, -2300],
    ],
  },
  {
    name: 'the west side of the porch around four sides',
    porch: fourSidedPorchWithGap,
    edgeId: 'west',
    ends: [
      [-2300, -2300],
      [-2300, 8300],
    ],
  },
  {
    name: 'the east side of the porch around four sides',
    porch: fourSidedPorchWithGap,
    edgeId: 'east',
    ends: [
      [12300, -2300],
      [12300, 8300],
    ],
  },
  {
    name: 'the north side of the east arm of the porch around four sides',
    porch: fourSidedPorchWithGap,
    edgeId: 'north-east',
    ends: [
      [12300, 8300],
      [4700, 8300],
    ],
  },
]

describe('the fascia of a porch with inside corners where an eave runs straight along two bodies', () => {
  it.each(STRAIGHT_EAVES)('is one board along $name', ({ porch, edgeId, ends }) => {
    const boards = roofOfAlonePorch(porch()).fascias.filter((fascia) => fascia.edgeId === edgeId)

    expect(boards).toHaveLength(1)
    expect(runsBetween(boards[0]!, ...ends)).toBe(true)
  })

  it.each([
    ['the wrap-around porch', wrapAroundPorch],
    ['the porch around three sides', threeSidedPorch],
    ['the T', () => teePorch(8000)],
    ['the porch around four sides', fourSidedPorchWithGap],
  ])('has no two boards that meet end to end on one line on %s', (_name, porch) => {
    expect(boardsMeetingOnOneLine(roofOfAlonePorch(porch()).fascias)).toStrictEqual([])
  })
})

describe('the soffit of a porch with inside corners where an eave runs straight along two bodies', () => {
  it.each(STRAIGHT_EAVES.filter(({ edgeId }) => edgeId !== 'front'))(
    'is one four-cornered board along $name',
    ({ porch, edgeId, ends }) => {
      const boards = roofOfAlonePorch(porch()).soffits.filter((soffit) => soffit.edgeId === edgeId)

      expect(boards).toHaveLength(1)
      expect(boards[0]?.corners).toHaveLength(4)
      for (const end of ends) {
        expect(boards[0]?.corners.some((corner) => near(corner, { x: end[0], y: end[1] }))).toBe(
          true,
        )
      }
    },
  )
})
