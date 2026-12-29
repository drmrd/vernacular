// Invented rooms for the ceiling covers of finish regions, and the shapes their pieces must fill.
// The walls are 100 mm thick, so a face of a room lies 50 mm inside the center line of its wall.

import { expect } from 'vitest'
import { pointInPolygon, polygonArea } from '../geometry/polygon'
import { ceilingCovers } from '../index'
import type { FinishRegionInput } from '../index'
import type {
  AlongRef,
  CeilingPoint,
  FaceRun,
  FinishRegion,
  FinishRegionPart,
  FinishRegionScope,
  WallFaceId,
} from '../model/finish-regions'
import type { Point, RoomRecord, Wall } from '../model/types'
import { houseInput } from './finish-region-covers-test-support'
import { areaOf, type Piece } from './finish-region-pieces-test-support'
import { HOUSE_WALLS, roomRecord, wall } from './outdoor-faces-test-support'

export const ROOM: FinishRegionScope = { kind: 'room', roomRecordId: 'house-room' }

/** The walls of a closed ring through the corners, each named for the corner it starts at. */
export function loopWalls(corners: Readonly<Record<string, Point>>): Wall[] {
  return Object.entries(corners).map(([id, start], index, all) =>
    wall(id, start, all[(index + 1) % all.length]![1]),
  )
}

/** An L: 6000 wide up to 2000 mm, and 3000 wide from there up to 4000 mm. */
export const L_WALLS: readonly Wall[] = loopWalls({
  south: { x: 0, y: 0 },
  east: { x: 6000, y: 0 },
  step: { x: 6000, y: 2000 },
  rise: { x: 3000, y: 2000 },
  north: { x: 3000, y: 4000 },
  west: { x: 0, y: 4000 },
})

/** A record for the room around the walls that holds the point 500 mm east and north of zero. */
export function recordOf(boundary: readonly Wall[], details: Partial<RoomRecord> = {}): RoomRecord {
  const bound = { id: 'house-room', anchor: { x: 500, y: 500 }, ...details }
  return roomRecord(
    boundary.map(({ id }) => id),
    bound,
  )
}

/** The input for one room. `boundary` is the walls of its outline, when `walls` holds more. */
export function roomInput(
  regions: readonly FinishRegion[],
  walls: readonly Wall[] = HOUSE_WALLS,
  boundary: readonly Wall[] = walls,
): FinishRegionInput {
  return houseInput({ walls, records: [recordOf(boundary)], regions })
}

export function ceiling(...parts: FinishRegionPart[]): FinishRegion {
  return { id: 'cornice', scope: ROOM, parts }
}

const BORDER_MM = 450

export function border(depthMm = BORDER_MM, run: FaceRun = { kind: 'all' }): FinishRegionPart {
  return { kind: 'ceiling-band', run, depthMm }
}

export function pointOn(face: WallFaceId, along: AlongRef, inMm?: number): CeilingPoint {
  return { ...face, along, ...(inMm === undefined ? {} : { inMm }) }
}

/** The pieces of every cover of every room. */
export function ceilingPieces(input: FinishRegionInput): Piece[] {
  return ceilingCovers(input).flatMap(({ covers }) => covers.flatMap(({ pieces }) => pieces))
}

type Span = readonly [number, number]

/** A part of the plan: which points are in it, and its area. */
export interface Shape {
  readonly has: (point: Point) => boolean
  readonly areaMm2: number
}

export function shapeOf(corners: readonly Point[]): Shape {
  return {
    has: (point) => pointInPolygon(point, corners),
    areaMm2: Math.abs(polygonArea([...corners])),
  }
}

/** The rectangle from the first to the second x, and from the first to the second y. */
export function rect([west, east]: Span, [south, north]: Span): Shape {
  return shapeOf([
    { x: west, y: south },
    { x: east, y: south },
    { x: east, y: north },
    { x: west, y: north },
  ])
}

/** The shape without a shape that lies all inside it. */
export function less(outer: Shape, inner: Shape): Shape {
  return {
    has: (point) => outer.has(point) && !inner.has(point),
    areaMm2: outer.areaMm2 - inner.areaMm2,
  }
}

/** Shapes that do not overlap, as one. */
export function together(...shapes: Shape[]): Shape {
  return {
    has: (point) => shapes.some((shape) => shape.has(point)),
    areaMm2: shapes.reduce((sum, shape) => sum + shape.areaMm2, 0),
  }
}

const STEP_MM = 100
/** Off the round numbers, so that no point of the grid lies on a side or a halving line. */
const WEST_MM = -697.3
const SOUTH_MM = -888.1
const COLUMNS = 94
const ROWS = 75
const SHOWN = 5

const GRID: readonly Point[] = Array.from({ length: COLUMNS * ROWS }, (_, index) => ({
  x: WEST_MM + (index % COLUMNS) * STEP_MM,
  y: SOUTH_MM + Math.floor(index / COLUMNS) * STEP_MM,
}))

/**
 * The first points of a grid over the plan that the shape has and not exactly one piece holds, or
 * that the shape has not and a piece holds. Only the points that `isAsked` lets through count.
 */
export function strays(
  pieces: readonly Piece[],
  { has }: Pick<Shape, 'has'>,
  isAsked: (point: Point) => boolean = () => true,
): string[] {
  return GRID.filter(isAsked)
    .flatMap((point) => {
      const holders = pieces.filter((piece) => pointInPolygon(point, piece)).length
      if (holders === (has(point) ? 1 : 0)) return []
      return [`${Math.round(point.x)},${Math.round(point.y)} in ${holders} pieces`]
    })
    .slice(0, SHOWN)
}

/** Areas agree to within 50 square millimeters. */
const AREA_DIGITS = -2

/** Passes when the pieces fill the shape, with no gap and no overlap. */
export function expectFilled(pieces: readonly Piece[], shape: Shape): void {
  expect(strays(pieces, shape)).toEqual([])
  expect(areaOf(pieces)).toBeCloseTo(shape.areaMm2, AREA_DIGITS)
}

const BESIDE_MM = 5

/**
 * True when one piece lies on each side of the line from a corner of a room to the corner of the
 * border inside it, so that two strips meet on that line.
 */
export function meetOn(pieces: readonly Piece[], corner: Point, inner: Point): boolean {
  const length = Math.hypot(inner.x - corner.x, inner.y - corner.y)
  const aside = {
    x: (-(inner.y - corner.y) / length) * BESIDE_MM,
    y: ((inner.x - corner.x) / length) * BESIDE_MM,
  }
  const holders = [1, -1].map((sign) => {
    const point = {
      x: (corner.x + inner.x) / 2 + sign * aside.x,
      y: (corner.y + inner.y) / 2 + sign * aside.y,
    }
    return pieces.filter((piece) => pointInPolygon(point, piece))
  })
  const [one = [], two = []] = holders
  return one.length === 1 && two.length === 1 && one[0] !== two[0]
}
