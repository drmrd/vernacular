import { describe, expect, it } from 'vitest'

import { deriveSceneGraph, type Point, type Project, type RoomSceneNode } from '../../core'
import {
  ONE_ROOM,
  TWO_ROOMS,
  houseUnder,
  upperRoomAt,
  upperStory,
  type UpperLine,
} from '../../core/scene/outer-wall-faces-test-support'
import { projectOf, stackAt } from '../../core/scene/room-cut-test-support'
import { LOWER, WIDE, lower } from '../../core/scene/sides-over-ceiling-test-support'
import { TWO_WALLS_IN_LINE } from './room-band-wall-face-test-support'
import { DEEP_SLAB_MM } from './room-slab-band-test-support'
import { overlayLinesOf, type DrawnLine } from './room-slab-joint-test-support'

// Cutting the band into one mesh for each wall adds no line to the overlay: where the band passes
// from one wall to the next in one plane, no upright is drawn.

const TENTHS = 10
const rounded = (value: number) => Math.round(value * TENTHS) / TENTHS || 0

type Span = [number, number]

function joined(spans: readonly Span[]): Span[] {
  const result: Span[] = []
  for (const [low, high] of [...spans].sort((a, b) => a[0] - b[0])) {
    const last = result.at(-1)
    if (last !== undefined && low <= last[1]) last[1] = Math.max(last[1], high)
    else result.push([low, high])
  }
  return result
}

/** The line that carries the drawn segment, and the stretch of it that the segment covers. */
function carried(drawn: DrawnLine): [string, Span] {
  const [from, to] = drawn.map(({ x, y, z }) => [x, y, z].map(rounded))
  const axis = [0, 1, 2].find((index) => from![index] !== to![index]) ?? 0
  const others = from!.map((value, index) => (index === axis ? '*' : value))
  const ends = [from![axis]!, to![axis]!].sort((a, b) => a - b) as Span
  return [others.join(' '), ends]
}

/** What the overlay draws on the room, however many meshes share the drawing of one line. */
function drawingOf(room: RoomSceneNode): Record<string, Span[]> {
  const lines = new Map<string, Span[]>()
  for (const [line, span] of overlayLinesOf(room).map(carried)) {
    lines.set(line, [...(lines.get(line) ?? []), span])
  }
  return Object.fromEntries([...lines].sort().map(([line, spans]) => [line, joined(spans)]))
}

const STACK = { ...stackAt({ x: 1500, y: 0 }), baseFloorId: LOWER }

const HOUSES: readonly [string, () => Project][] = [
  ['one room', () => houseUnder(ONE_ROOM)],
  ['two walls in line', () => houseUnder(TWO_WALLS_IN_LINE)],
  ['a wall past two rooms', () => houseUnder(TWO_ROOMS)],
  ['a chimney through a wall', () => projectOf([lower(WIDE), upperStory(ONE_ROOM)], [STACK])],
]

describe('the overlay lines of an upper room with a wall behind each stretch of its band', () => {
  it.each(HOUSES)('are those of a band that names no wall, for %s', (_name, project) => {
    const room = upperRoomAt(deriveSceneGraph(project()), { x: 500, y: 500 })

    expect(drawingOf(room)).toEqual(drawingOf({ ...room, outerWallFaces: [] }))
  })
})

const turned = ({ x, y }: Point, degrees: number): Point => {
  const angle = (degrees * Math.PI) / 180
  return {
    x: x * Math.cos(angle) - y * Math.sin(angle),
    y: x * Math.sin(angle) + y * Math.cos(angle),
  }
}

function turnedPlan(lines: readonly UpperLine[], degrees: number): UpperLine[] {
  return lines.map(([fromX, fromY, toX, toY]) => {
    const from = turned({ x: fromX, y: fromY }, degrees)
    const to = turned({ x: toX, y: toY }, degrees)
    return [from.x, from.y, to.x, to.y]
  })
}

/** Each upright line of the overlay as its place on the plan before the turn, and its heights. */
function uprightsOf(room: RoomSceneNode, degrees: number): string[] {
  return overlayLinesOf(room)
    .filter(([from, to]) => rounded(from!.y) !== rounded(to!.y))
    .map((drawn) => {
      const { x, y } = turned({ x: drawn[0]!.x, y: 0 - drawn[0]!.z }, -degrees)
      const [foot, head] = drawn.map((end) => rounded(end.y)).sort((a, b) => a - b)
      return `${rounded(x)},${rounded(y)} from ${foot} to ${head}`
    })
    .sort()
}

// The side faces stand 0.1 mm inside the outline, so the two that meet at a corner of the room do
// not end at one point, and each draws an upright of its own.
const UPRIGHTS_AT_THE_CORNERS = [
  '-100,-99.9',
  '-99.9,-100',
  '3099.9,-100',
  '3100,-99.9',
  '3100,3099.9',
  '3099.9,3100',
  '-99.9,3100',
  '-100,3099.9',
]
  .map((place) => `${place} from ${-DEEP_SLAB_MM} to 0`)
  .sort()

// On a plan turned this far, the two corners where the walls in line meet differ in their last
// digits, and are one point only at the precision that a geometry stores.
const TURN_DEGREES = 17

describe('the upright overlay lines of the band', () => {
  it.each([
    ['one room', ONE_ROOM, 0],
    ['two walls in line on a turned plan', TWO_WALLS_IN_LINE, TURN_DEGREES],
  ])('stand two at each corner and nowhere else, for %s', (_name, lines, degrees) => {
    const project = houseUnder(turnedPlan(lines, degrees))
    const room = upperRoomAt(deriveSceneGraph(project), turned({ x: 500, y: 500 }, degrees))

    expect(uprightsOf(room, degrees)).toEqual(UPRIGHTS_AT_THE_CORNERS)
  })
})
