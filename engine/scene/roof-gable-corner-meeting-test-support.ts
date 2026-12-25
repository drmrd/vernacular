import type { Point, RoofSceneNode } from '../../core'

import {
  normalOf,
  shedHeightAt,
  spotName,
  type Spot,
  type Triangle,
} from './roof-gable-corner-test-support'

const ON_LINE_MM = 0.05
const CORNER_REACH_MM = 1000
const UPRIGHT_LIMIT = 0.01
const PLATE_MM = shedHeightAt(0)

interface WallLine {
  edgeId: string
  from: Point
  along: Point
  left: Point
  length: number
  /** How far the outside and inside face lines lie to the left of the edge line. */
  shift: { outside: number; inside: number }
}

/** Where the face lines of two gable walls cross: the ends of the miter between them. */
export interface Meeting {
  walls: readonly [WallLine, WallLine]
  outside: Point
  inside: Point
}

const minus = (a: Point, b: Point): Point => ({ x: a.x - b.x, y: a.y - b.y })
const dot = (a: Point, b: Point): number => a.x * b.x + a.y * b.y
const cross = (a: Point, b: Point): number => a.x * b.y - a.y * b.x

function wallLine(node: RoofSceneNode, edgeId: string): WallLine {
  const wall = node.gableWalls.find((each) => each.edgeId === edgeId)!
  const run = minus(wall.to, wall.from)
  const length = Math.hypot(run.x, run.y)
  const along = { x: run.x / length, y: run.y / length }
  const half = wall.thickness / 2
  return {
    edgeId,
    from: wall.from,
    along,
    left: { x: -along.y, y: along.x },
    length,
    shift: { outside: wall.centerOffset - half, inside: wall.centerOffset + half },
  }
}

function faceStart({ from, left, shift }: WallLine, side: 'outside' | 'inside'): Point {
  return { x: from.x + shift[side] * left.x, y: from.y + shift[side] * left.y }
}

function crossingOf(a: WallLine, b: WallLine, side: 'outside' | 'inside'): Point {
  const start = faceStart(a, side)
  const run = cross(minus(faceStart(b, side), start), b.along) / cross(a.along, b.along)
  return { x: start.x + run * a.along.x, y: start.y + run * a.along.y }
}

export function meetingOf(node: RoofSceneNode, edgeIds: readonly [string, string]): Meeting {
  const walls = [wallLine(node, edgeIds[0]), wallLine(node, edgeIds[1])] as const
  return {
    walls,
    outside: crossingOf(...walls, 'outside'),
    inside: crossingOf(...walls, 'inside'),
  }
}

/** The top of either wall over a plan point, because the roof slope cuts both of them. */
const topOf = (point: Point): number => shedHeightAt(point.y)

const isOn = (start: Point, direction: Point, point: Point): boolean =>
  Math.abs(cross(minus(point, start), direction)) / Math.hypot(direction.x, direction.y) <
  ON_LINE_MM

const isOnMiter = ({ inside, outside }: Meeting, point: Point): boolean =>
  isOn(inside, minus(outside, inside), point)

const ofWall = (triangles: readonly Triangle[], { edgeId }: WallLine): Triangle[] =>
  triangles.filter((each) => each.edgeId === edgeId)

const middleOf = ({ from, along, length }: WallLine): Point => ({
  x: from.x + (along.x * length) / 2,
  y: from.y + (along.y * length) / 2,
})

/** The triangles that lie on the miter. */
export const onMiter = (triangles: readonly Triangle[], meeting: Meeting): Triangle[] =>
  triangles.filter((each) => each.corners.every((spot) => isOnMiter(meeting, spot)))

/** The wall of a triangle, and the way it looks in plan as a step of -1, 0, or 1 on each axis. */
export function planFacing({ edgeId, corners }: Triangle): string {
  const normal = normalOf(corners)
  const length = Math.hypot(...normal)
  return `${edgeId} ${Math.round(normal[0] / length)},${Math.round(normal[1] / length)}`
}

/** The triangles that do not look from the middle of their own wall toward where they stand. */
export function facingTheirOwnWall(triangles: readonly Triangle[], { walls }: Meeting): string[] {
  return triangles
    .filter(({ edgeId, corners }) => {
      const middle = middleOf(walls.find((wall) => wall.edgeId === edgeId)!)
      const [east, north] = normalOf(corners)
      return corners.some((spot) => dot({ x: east, y: north }, minus(spot, middle)) <= 0)
    })
    .map(({ edgeId, corners }) => `${edgeId} ${corners.map(spotName).join(' ')}`)
}

/** For each face of each wall, its vertices at the end toward the corner, and where they belong. */
export function faceEnds(triangles: readonly Triangle[], meeting: Meeting) {
  const sides = ['outside', 'inside'] as const
  const ends = meeting.walls.flatMap((wall) =>
    sides.map((side) => {
      const spots = ofWall(triangles, wall)
        .filter((each) => each.side === side)
        .flatMap((each) => each.corners)
      const toward = Math.sign(dot(minus(meeting[side], wall.from), wall.along) - wall.length / 2)
      const reach = (spot: Spot): number => toward * dot(minus(spot, wall.from), wall.along)
      const furthest = Math.max(...spots.map(reach))
      const found = spots.filter((spot) => furthest - reach(spot) < ON_LINE_MM).map(spotName)
      const point = meeting[side]
      const expected = [PLATE_MM, topOf(point)].map((h) => spotName({ ...point, h }))
      const face = `${wall.edgeId} ${side}`
      return { found: [face, ...new Set(found)].sort(), expected: [face, ...expected].sort() }
    }),
  )
  return { found: ends.map((end) => end.found), expected: ends.map((end) => end.expected) }
}

/** The vertices of either wall that lie past the miter, on the other wall's side of it. */
export function spotsPastTheMiter(triangles: readonly Triangle[], meeting: Meeting): string[] {
  const miter = minus(meeting.outside, meeting.inside)
  return meeting.walls.flatMap((wall) => {
    const own = Math.sign(cross(miter, minus(middleOf(wall), meeting.inside)))
    return ofWall(triangles, wall)
      .flatMap((each) => each.corners)
      .filter((spot) => !isOnMiter(meeting, spot))
      .filter((spot) => Math.sign(cross(miter, minus(spot, meeting.inside))) !== own)
      .map((spot) => `${wall.edgeId} ${spotName(spot)}`)
  })
}

function isUpright({ corners }: Triangle): boolean {
  const [east, north, up] = normalOf(corners)
  return Math.abs(up) < UPRIGHT_LIMIT * Math.hypot(east, north, up)
}

/** The crossings that the top or the bottom of a wall does not reach. */
export function unreachedEnds(triangles: readonly Triangle[], meeting: Meeting): string[] {
  return meeting.walls.flatMap((wall) => {
    const drawn = new Set(
      ofWall(triangles, wall)
        .filter((each) => each.side === null && !isUpright(each))
        .flatMap((each) => each.corners.map(spotName)),
    )
    return [meeting.inside, meeting.outside]
      .flatMap((point) => [PLATE_MM, topOf(point)].map((h) => spotName({ ...point, h })))
      .filter((name) => !drawn.has(name))
      .map((name) => `${wall.edgeId} ${name}`)
  })
}

/** The upright faces at the corner that are neither a wall face nor part of the miter. */
export function uprightFacesAcross(triangles: readonly Triangle[], meeting: Meeting): string[] {
  const nearby = (spot: Spot): boolean =>
    Math.hypot(spot.x - meeting.inside.x, spot.y - meeting.inside.y) < CORNER_REACH_MM
  return meeting.walls.flatMap((wall) =>
    ofWall(triangles, wall)
      .filter((each) => isUpright(each) && each.corners.some(nearby))
      .filter(({ corners }) => !corners.every((spot) => isOnMiter(meeting, spot)))
      .filter(({ corners }) =>
        (['outside', 'inside'] as const).every(
          (side) => !corners.every((spot) => isOn(faceStart(wall, side), wall.along, spot)),
        ),
      )
      .map(({ corners }) => `${wall.edgeId} ${corners.map(spotName).join(' ')}`),
  )
}

/** Whether the point lies in the triangle or on its border, wound either way. */
function encloses(corners: readonly Point[], point: Point): boolean {
  const turns = corners.map((from, n) => {
    const to = corners[(n + 1) % corners.length]!
    return Math.sign(cross(minus(to, from), minus(point, from)))
  })
  return turns.every((turn) => turn >= 0) || turns.every((turn) => turn <= 0)
}

/** The walls whose tops lie over the plan point. */
export function topOwnersAt(triangles: readonly Triangle[], point: Point): string[] {
  const over = triangles.filter(
    (each) =>
      each.side === null &&
      !isUpright(each) &&
      normalOf(each.corners)[2] > 0 &&
      encloses(each.corners, point),
  )
  return [...new Set(over.map((each) => each.edgeId))].sort()
}

/** Whether the triangle, which lies on the miter, holds the place `run` along it at height `h`. */
function holds(
  { corners }: Triangle,
  meeting: Meeting,
  place: { run: number; h: number },
): boolean {
  const miter = minus(meeting.outside, meeting.inside)
  const flat = corners.map((spot) => ({
    x: dot(minus(spot, meeting.inside), miter) / Math.hypot(miter.x, miter.y),
    y: spot.h,
  }))
  return encloses(flat, { x: place.run, y: place.h })
}

const SAMPLES = 6
const HALF_STEP = 0.5
/** Places along the miter, clear of its ends. */
const FRACTIONS = Array.from({ length: SAMPLES }, (_, n) => (n + HALF_STEP) / SAMPLES)
const NEAR_TOP_MM = 20

/**
 * The walls that draw on the miter at places below and above the roof, beside what belongs there.
 * Each wall is a closed solid with its top in the roof plane, so both draw below it and none above.
 */
export function miterCover(triangles: readonly Triangle[], meeting: Meeting) {
  const miter = minus(meeting.outside, meeting.inside)
  const closing = onMiter(triangles, meeting)
  const both = meeting.walls.map(({ edgeId }) => edgeId).sort()
  const places = FRACTIONS.flatMap((fraction) => {
    const top = topOf({
      x: meeting.inside.x + fraction * miter.x,
      y: meeting.inside.y + fraction * miter.y,
    })
    const run = fraction * Math.hypot(miter.x, miter.y)
    return [
      { run, h: (PLATE_MM + top) / 2, owners: both },
      { run, h: top - NEAR_TOP_MM, owners: both },
      { run, h: top + NEAR_TOP_MM, owners: [] },
    ]
  })
  const ownersAt = (place: { run: number; h: number }): string[] =>
    [
      ...new Set(closing.filter((each) => holds(each, meeting, place)).map((each) => each.edgeId)),
    ].sort()
  return { found: places.map(ownersAt), expected: places.map(({ owners }) => owners) }
}
