import { describe, expect, it } from 'vitest'
import type { Point } from '../model/types'
import { pointBetween, rotatePoint, translatePoint } from './point'
import { pointInPolygon } from './polygon'
import { snapPointToDerivedGrid } from './tolerance'

const ORIGIN: Point = { x: 0, y: 0 }
const FAR_FROM_ORIGIN: Point = { x: 100_000, y: 100_000 }
const TURNS_DEGREES = [7, 30, 45, 123]
const DEGREES_PER_HALF_TURN = 180
const EDGE_FRACTIONS = [0, 1 / 2, 1 / 3]

const RECTANGLE: readonly Point[] = [
  { x: 0, y: 0 },
  { x: 4000, y: 0 },
  { x: 4000, y: 3000 },
  { x: 0, y: 3000 },
]

/** The inside corner is at (2000, 2000). */
const L_SHAPE: readonly Point[] = [
  { x: 0, y: 0 },
  { x: 4000, y: 0 },
  { x: 4000, y: 2000 },
  { x: 2000, y: 2000 },
  { x: 2000, y: 4000 },
  { x: 0, y: 4000 },
]

/** 0.00001 mm off the rectangle: beside each edge, then past a corner. */
const JUST_OUTSIDE_THE_RECTANGLE: readonly Point[] = [
  { x: 2000, y: -0.00001 },
  { x: 4000.00001, y: 1500 },
  { x: 2000, y: 3000.00001 },
  { x: -0.00001, y: 1500 },
  { x: 4000.00001, y: 0 },
  { x: -0.00001, y: 0 },
  { x: 4000.00001, y: 3000.00001 },
]

/** Beside two edges, 1.42 steps of the derived-coordinate grid out. */
const AS_FAR_OFF_AS_ROUNDING: readonly Point[] = [
  { x: 2000, y: -0.00000142 },
  { x: 4000.00000142, y: 1500 },
]

/** Beside the same two edges, 3 steps of the grid out. */
const TWICE_AS_FAR_OFF: readonly Point[] = [
  { x: 2000, y: -0.000003 },
  { x: 4000.000003, y: 1500 },
]

const FAR_ALONG_THE_EDGE_LINES: readonly Point[] = [
  { x: 12000, y: 0 },
  { x: -8000, y: 0 },
  { x: 4000, y: 9000 },
  { x: 0, y: -6000 },
]

function turned(points: readonly Point[], degrees: number, offset: Point = ORIGIN): Point[] {
  const radians = (degrees * Math.PI) / DEGREES_PER_HALF_TURN
  return points.map((point) => translatePoint(rotatePoint(point, ORIGIN, radians), offset))
}

/** Each corner of the polygon, and the point halfway and a third of the way along each edge. */
function boundaryPoints(polygon: readonly Point[]): Point[] {
  return polygon.flatMap((start, index) => {
    const end = polygon[(index + 1) % polygon.length] ?? start
    return EDGE_FRACTIONS.map((fraction) => pointBetween(start, end, fraction))
  })
}

function countedOutside(points: readonly Point[], polygon: readonly Point[]): Point[] {
  return points.filter((point) => !pointInPolygon(point, polygon))
}

function countedInside(points: readonly Point[], polygon: readonly Point[]): Point[] {
  return points.filter((point) => pointInPolygon(point, polygon))
}

/** The boundary points that are missed as computed, rounded, and rounded with their polygon. */
function missedWithAndWithoutRounding(polygon: readonly Point[]): Point[] {
  const points = boundaryPoints(polygon)
  const rounded = points.map(snapPointToDerivedGrid)
  return [
    ...countedOutside(points, polygon),
    ...countedOutside(rounded, polygon),
    ...countedOutside(rounded, polygon.map(snapPointToDerivedGrid)),
  ]
}

describe('pointInPolygon on the boundary of a turned polygon', () => {
  it.each(TURNS_DEGREES)(
    'counts each corner and edge point of a rectangle turned by %i degrees as inside',
    (degrees) => {
      const rectangle = turned(RECTANGLE, degrees)

      expect(countedOutside(boundaryPoints(rectangle), rectangle)).toEqual([])
    },
  )

  it.each(TURNS_DEGREES)(
    'keeps the edge points of a rectangle turned by %i degrees inside after rounding',
    (degrees) => {
      expect(missedWithAndWithoutRounding(turned(RECTANGLE, degrees))).toEqual([])
    },
  )

  it.each(TURNS_DEGREES)(
    'keeps the edge points inside 100 m from the origin, turned by %i degrees',
    (degrees) => {
      const rectangle = turned(RECTANGLE, degrees, FAR_FROM_ORIGIN)

      expect(missedWithAndWithoutRounding(rectangle)).toEqual([])
    },
  )

  it.each(TURNS_DEGREES)(
    'counts the edge points at the inside corner of an L-shape turned by %i degrees as inside',
    (degrees) => {
      expect(missedWithAndWithoutRounding(turned(L_SHAPE, degrees))).toEqual([])
    },
  )

  it.each(TURNS_DEGREES)(
    'counts the same edge points as inside for the other winding, turned by %i degrees',
    (degrees) => {
      const shapes = [turned(RECTANGLE, degrees), turned(L_SHAPE, degrees)]

      const missed = shapes.flatMap((shape) =>
        countedOutside(boundaryPoints(shape), [...shape].reverse()),
      )

      expect(missed).toEqual([])
    },
  )

  it.each(TURNS_DEGREES)(
    'counts a point 0.00001 mm off a rectangle turned by %i degrees as outside',
    (degrees) => {
      const points = turned(JUST_OUTSIDE_THE_RECTANGLE, degrees)

      expect(countedInside(points, turned(RECTANGLE, degrees))).toEqual([])
    },
  )

  it('counts a point as far off an edge as rounding can put it as inside, and one twice as far as outside', () => {
    expect(countedOutside(AS_FAR_OFF_AS_ROUNDING, RECTANGLE)).toEqual([])
    expect(countedInside(TWICE_AS_FAR_OFF, RECTANGLE)).toEqual([])
  })

  it.each(TURNS_DEGREES)(
    'counts a far point on the line of an edge as outside, turned by %i degrees',
    (degrees) => {
      const points = turned(FAR_ALONG_THE_EDGE_LINES, degrees)

      expect(countedInside(points, turned(RECTANGLE, degrees))).toEqual([])
    },
  )
})
