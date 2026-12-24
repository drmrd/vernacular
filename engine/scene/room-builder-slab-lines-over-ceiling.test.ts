import { describe, expect, it } from 'vitest'

import type { PlanEdge, Point, RoomSceneNode } from '../../core'
import { SIDE_FACE_INSET_MM } from './room-side-face-test-support'
import { DEEP_SLAB_MM, deep } from './room-slab-band-test-support'
import {
  SQUARE_MM,
  isAtHeight,
  linesAlong,
  overlayLinesOf,
  sidesAlong,
  squareRoom,
  type DrawnLine,
  type PlanLine,
  type Run,
} from './room-slab-joint-test-support'

// The foot of a slab side lies in the plane of the ceiling below. Where the side stands over that
// ceiling, the edge overlay draws no foot line, and every other line of the slab stays.

const FAR = SQUARE_MM - SIDE_FACE_INSET_MM
const UPRIGHT_RISE_MM = 1

const SIDE_NAMES = ['north', 'east', 'south', 'west'] as const
type SideName = (typeof SIDE_NAMES)[number]

/** Each side of the square room: on the boundary, where the caps end, and inset, where its face is. */
const BOUNDARY: Record<SideName, PlanLine> = {
  north: { axis: 'y', at: SQUARE_MM },
  east: { axis: 'x', at: SQUARE_MM },
  south: { axis: 'y', at: 0 },
  west: { axis: 'x', at: 0 },
}
const FACE: Record<SideName, PlanLine> = {
  north: { axis: 'y', at: FAR },
  east: { axis: 'x', at: FAR },
  south: { axis: 'y', at: SIDE_FACE_INSET_MM },
  west: { axis: 'x', at: SIDE_FACE_INSET_MM },
}

const WHOLE: Run[] = [[0, SQUARE_MM]]

function stretch(from: Point, to: Point): PlanEdge {
  return { from, to }
}

function eastStretch(fromY: number, toY: number): PlanEdge {
  return stretch({ x: SQUARE_MM, y: fromY }, { x: SQUARE_MM, y: toY })
}

function northStretch(fromX: number, toX: number): PlanEdge {
  return stretch({ x: fromX, y: SQUARE_MM }, { x: toX, y: SQUARE_MM })
}

/** The square room over a story below, with stretches of its outline over a ceiling there. */
function overCeiling(sidesOverCeiling: readonly PlanEdge[]): RoomSceneNode {
  const room = deep(squareRoom())
  return { ...room, outerPolygon: room.polygon, sidesOverCeiling } as RoomSceneNode
}

const isUpright = ([from, to]: DrawnLine) => Math.abs(to!.y - from!.y) > UPRIGHT_RISE_MM
const isAtTheTop = (drawn: DrawnLine) => isAtHeight(drawn, 0)
const isAtTheFoot = (drawn: DrawnLine) => isAtHeight(drawn, -DEEP_SLAB_MM)

function uprightText([from, to]: DrawnLine): string {
  const heights = [from!.y, to!.y].sort((a, b) => a - b).map(Math.round)
  return `${from!.x.toFixed(1)}, ${(0 - from!.z).toFixed(1)} from ${heights.join(' to ')}`
}

function runsBySide(room: RoomSceneNode, lines: Record<SideName, PlanLine>, height: number) {
  return Object.fromEntries(SIDE_NAMES.map((side) => [side, linesAlong(room, lines[side], height)]))
}

/** Every line that the overlay draws, sorted into the foot, the top, the uprights, and the rest. */
function drawingOf(room: RoomSceneNode) {
  const lines = overlayLinesOf(room)
  return {
    foot: runsBySide(room, FACE, -DEEP_SLAB_MM),
    topOfFaces: runsBySide(room, FACE, 0),
    topCap: runsBySide(room, BOUNDARY, 0),
    uprights: lines.filter(isUpright).map(uprightText).sort(),
    elsewhere: lines.filter(
      (drawn) => !isUpright(drawn) && !isAtTheTop(drawn) && !isAtTheFoot(drawn),
    ),
  }
}

const FULL_FOOT = { north: WHOLE, east: WHOLE, south: WHOLE, west: WHOLE }

const cases: [string, PlanEdge[], Partial<Record<SideName, Run[]>>][] = [
  ['the whole east side', [eastStretch(0, SQUARE_MM)], { east: [] }],
  [
    'the middle of the east side',
    [eastStretch(1000, 2000)],
    {
      east: [
        [0, 1000],
        [2000, SQUARE_MM],
      ],
    },
  ],
  [
    'the middle of the east side, given against the outline',
    [eastStretch(2000, 1000)],
    {
      east: [
        [0, 1000],
        [2000, SQUARE_MM],
      ],
    },
  ],
  [
    'two sides from the corner where they meet',
    [eastStretch(1200, SQUARE_MM), northStretch(SQUARE_MM, 500)],
    { east: [[0, 1200]], north: [[0, 500]] },
  ],
  [
    'two stretches of one side',
    [eastStretch(500, 1000), eastStretch(2000, 2500)],
    {
      east: [
        [0, 500],
        [1000, 2000],
        [2500, SQUARE_MM],
      ],
    },
  ],
]

describe.each(cases)('the edge overlay on a slab over %s', (_name, stretches, footLeft) => {
  const room = overCeiling(stretches)

  it('draws the foot of the sides everywhere but there, and every other line as before', () => {
    const before = drawingOf(deep(squareRoom()))

    expect(before.foot).toEqual(FULL_FOOT)
    expect(drawingOf(room)).toEqual({ ...before, foot: { ...FULL_FOOT, ...footLeft } })
  })

  it('keeps the side faces all round', () => {
    for (const side of SIDE_NAMES) {
      expect(sidesAlong(room, FACE[side]), side).toEqual({ band: WHOLE, floor: [] })
    }
  })
})
