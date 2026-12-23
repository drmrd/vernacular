// Invented roofs whose box gutters meet along one eave line, at a butt joint, or at a wall of
// another body, with the pitch, overhang, and plate of the joined samples. Each eave line stands
// at 2500 mm and lies 400 mm outside its wall. The rows of roofs are 6 m deep, so their south
// eave line is at y = -400 and their north eave line at y = 6400.
import { expect } from 'vitest'
import type { RoofGutter, RoofGutterSide } from '../index'
import type { Roof, RoofEdgeKind } from '../model/roof'
import type { Point, Project } from '../model/types'
import { gutteredOnEveryEave, TROUGH_HEIGHTS } from './joined-roof-gutters-test-support'
import { oneStory, roofOfCorners } from './joined-roof-samples-test-support'
import type { RoofGeometry } from './roof-geometry'
import {
  endAt,
  expectFacing,
  HOUSE_GUTTER,
  type ExpectedEnd,
  type Facing,
  type Heights,
} from './roof-gutter-samples-test-support'

export const SMALL_GUTTER: RoofGutter = { kind: 'box', width: 150, depth: 100, liner: 'terne' }
export const SMALL_HEIGHTS: Heights = { floor: 2400, eaveLine: 2500, backTop: 2575 }

export const ALIGNED_WING = 'roof-aligned-wing'
export const LOW_WING = 'roof-low-wing'
export const LEG_B = 'roof-leg-b'
export const ROW_MAIN = 'roof-row-main'
export const LEFT = 'roof-row-left'
export const RIGHT = 'roof-row-right'

export const EASTWARD: Facing = { x: 1, y: 0, z: 0 }
export const WESTWARD: Facing = { x: -1, y: 0, z: 0 }
export const SOUTHWARD: Facing = { x: 0, y: -1, z: 0 }

const ROW_DEPTH_MM = 6000
const ROW_SOUTH_EAVE_Y_MM = -400
const ROW_NORTH_EAVE_Y_MM = 6400
const HALF_CIRCLE_DEGREES = 180

function corner(point: Point, kind: RoofEdgeKind) {
  return { point, kind }
}

/** A gable wing whose west eave lies on the line of the west eave of the main roof. */
export function alignedWingRoof(): Roof {
  return roofOfCorners(ALIGNED_WING, [
    corner({ x: 0, y: 2000 }, 'gable'),
    corner({ x: 4000, y: 2000 }, 'eave'),
    corner({ x: 4000, y: 10000 }, 'gable'),
    corner({ x: 0, y: 10000 }, 'eave'),
  ])
}

export interface Row {
  fromX: number
  toX: number
  westKind: RoofEdgeKind
  eastKind: RoofEdgeKind
}

/** A roof with eaves to the south and north, between two sides of the given kinds. */
export function eaveRowRoof(id: string, { fromX, toX, westKind, eastKind }: Row): Roof {
  return roofOfCorners(id, [
    corner({ x: fromX, y: 0 }, 'eave'),
    corner({ x: toX, y: 0 }, eastKind),
    corner({ x: toX, y: ROW_DEPTH_MM }, 'eave'),
    corner({ x: fromX, y: ROW_DEPTH_MM }, westKind),
  ])
}

/** The same roof with no rake overhang, so that its troughs stop on its end walls. */
export function flushRowRoof(id: string, row: Row): Roof {
  return { ...eaveRowRoof(id, row), rakeOverhang: 0 }
}

/** A low gable wing whose eaves run west from under the rake of a row roof that starts at x = 0. */
export function lowWingRoof(): Roof {
  return roofOfCorners(LOW_WING, [
    corner({ x: -4000, y: 1500 }, 'eave'),
    corner({ x: 2000, y: 1500 }, 'gable'),
    corner({ x: 2000, y: 4500 }, 'eave'),
    corner({ x: -4000, y: 4500 }, 'gable'),
  ])
}

export function turnedPoint({ x, y }: Point, degrees: number): Point {
  const angle = (degrees * Math.PI) / HALF_CIRCLE_DEGREES
  return {
    x: x * Math.cos(angle) - y * Math.sin(angle),
    y: x * Math.sin(angle) + y * Math.cos(angle),
  }
}

export function turned(roof: Roof, degrees: number): Roof {
  const outline = roof.outline.map((edge) => ({
    ...edge,
    start: turnedPoint(edge.start, degrees),
  }))
  return { ...roof, outline }
}

export function turnedEnd(end: ExpectedEnd, degrees: number): ExpectedEnd {
  return {
    edgeId: end.edgeId,
    eave: turnedPoint(end.eave, degrees),
    back: turnedPoint(end.back, degrees),
    faces: { ...turnedPoint(end.faces, degrees), z: end.faces.z },
  }
}

function northOf({ x, y }: Point, distance: number): Point {
  return { x, y: y + distance }
}

export function movedNorth(roof: Roof, distance: number): Roof {
  const outline = roof.outline.map((edge) => ({ ...edge, start: northOf(edge.start, distance) }))
  return { ...roof, outline }
}

export function endMovedNorth(end: ExpectedEnd, distance: number): ExpectedEnd {
  return { ...end, eave: northOf(end.eave, distance), back: northOf(end.back, distance) }
}

/** The ends of the south and north troughs of a row roof that stop at `x`. */
export function rowEnds(x: number, faces: Facing, width = HOUSE_GUTTER.width): ExpectedEnd[] {
  return [
    {
      edgeId: 'south',
      eave: { x, y: ROW_SOUTH_EAVE_Y_MM },
      back: { x, y: ROW_SOUTH_EAVE_Y_MM + width },
      faces,
    },
    {
      edgeId: 'north',
      eave: { x, y: ROW_NORTH_EAVE_Y_MM },
      back: { x, y: ROW_NORTH_EAVE_Y_MM - width },
      faces,
    },
  ]
}

/** The roof has these trough ends and no others. */
export function expectExactlyEnds(
  { gutters }: RoofGeometry,
  expected: readonly ExpectedEnd[],
  heights: Heights = TROUGH_HEIGHTS,
): void {
  expect(gutters.ends, JSON.stringify(gutters.ends)).toHaveLength(expected.length)
  for (const end of expected) expectFacing(endAt(gutters.ends, end, heights), end.faces)
}

/** Both orders in which a project can store two roofs. */
export function bothOrders(first: Roof, second: Roof): Pick<Project, 'floors'>[] {
  return [oneStory([first, second]), oneStory([second, first])]
}

/** Two flush row roofs that meet at x = 5000 on edges of the joint kind. */
export function buttJoint(joint: RoofEdgeKind) {
  return {
    left: flushRowRoof(LEFT, { fromX: 0, toX: 5000, westKind: 'gable', eastKind: joint }),
    right: flushRowRoof(RIGHT, { fromX: 5000, toX: 10000, westKind: joint, eastKind: 'gable' }),
  }
}

export const JOINT_VARIANTS: { joint: RoofEdgeKind; degrees: number }[] = [
  { joint: 'gable', degrees: 0 },
  { joint: 'abutting', degrees: 0 },
  { joint: 'gable', degrees: 17 },
  { joint: 'abutting', degrees: 17 },
]

/** Three flush row roofs on one line, the middle one stored first. */
export function threeInARow(middleGutter: 'guttered' | 'bare'): Pick<Project, 'floors'> {
  const gables = { westKind: 'gable', eastKind: 'gable' } as const
  const a = flushRowRoof('roof-row-a', { fromX: 0, toX: 4000, ...gables })
  const b = flushRowRoof('roof-row-b', { fromX: 4000, toX: 7000, ...gables })
  const c = flushRowRoof('roof-row-c', { fromX: 7000, toX: 10000, ...gables })
  const middle = middleGutter === 'guttered' ? gutteredOnEveryEave(b) : b
  return oneStory([middle, gutteredOnEveryEave(c), gutteredOnEveryEave(a)])
}

export interface Run {
  from: Point
  to: Point
  top: number
}

/** The sides of one kind on the west edge join end to end into the one run, on the trough floor. */
export function expectWestRun(
  { gutters }: RoofGeometry,
  kind: RoofGutterSide['kind'],
  run: Run,
): void {
  const sides = gutters.sides.filter((side) => side.edgeId === 'west' && side.kind === kind)
  const heading = Math.sign(run.to.y - run.from.y)
  const inOrder = sides.sort((a, b) => heading * (a.from.y - b.from.y))
  const points = inOrder.flatMap(({ from, to }) => [from, to])
  const joints = points.slice(1, -1)

  expect(points[0]?.x).toBeCloseTo(run.from.x)
  expect(points[0]?.y).toBeCloseTo(run.from.y)
  expect(points.at(-1)?.x).toBeCloseTo(run.to.x)
  expect(points.at(-1)?.y, JSON.stringify(sides)).toBeCloseTo(run.to.y)
  for (let index = 0; index < joints.length; index += 2) {
    expect(joints[index]?.y).toBeCloseTo(joints[index + 1]?.y ?? Number.NaN)
  }
  for (const side of inOrder) {
    expect(side.bottom).toBeCloseTo(TROUGH_HEIGHTS.floor)
    expect(side.top).toBeCloseTo(run.top)
  }
}
