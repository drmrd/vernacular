import { expect } from 'vitest'
import { distance } from '../geometry/point'
import { polygonArea } from '../geometry/polygon'
import { LENGTH_TOLERANCE_MM } from '../geometry/tolerance'
import type { Roof, RoofEdgeKind } from '../model/roof'
import type { Point } from '../model/types'

const MINIMUM_FACE_CORNERS = 3

export type SampleSide = 'south' | 'east' | 'north' | 'west'

/** A plan point that may also carry a height; heights are compared only when both have one. */
export type MaybeHeightPoint = Point & { height?: number }

export interface PlanLine {
  from: MaybeHeightPoint
  to: MaybeHeightPoint
}

const SAMPLE_EDGE_STARTS: Record<SampleSide, Point> = {
  south: { x: 0, y: 0 },
  east: { x: 10000, y: 0 },
  north: { x: 10000, y: 6000 },
  west: { x: 0, y: 6000 },
}
const SIDES: readonly SampleSide[] = ['south', 'east', 'north', 'west']
/** The hip form: every side is an eave. */
export const HIP_KINDS: Record<SampleSide, RoofEdgeKind> = {
  south: 'eave',
  east: 'eave',
  north: 'eave',
  west: 'eave',
}

export const SAMPLE_PITCH = 0.5
export const SAMPLE_OVERHANG_MM = 400
export const SAMPLE_RAKE_OVERHANG_MM = 300
export const SAMPLE_PLATE_HEIGHT_MM = 2700

/** The gable form: the long sides are eaves and the short sides are gable ends. */
export const GABLE_KINDS: Record<SampleSide, RoofEdgeKind> = {
  south: 'eave',
  east: 'gable',
  north: 'eave',
  west: 'gable',
}

/** The shed form: the south side is the one eave. */
export const SHED_KINDS: Record<SampleSide, RoofEdgeKind> = {
  south: 'eave',
  east: 'gable',
  north: 'gable',
  west: 'gable',
}

/** A 10 m by 6 m roof, a hip unless the edge kinds say otherwise. */
export function sampleRoof(
  kinds: Partial<Record<SampleSide, RoofEdgeKind>> = {},
  overrides: Partial<Roof> = {},
): Roof {
  return {
    id: 'roof-sample',
    outline: SIDES.map((side) => ({
      id: side,
      start: { ...SAMPLE_EDGE_STARTS[side] },
      kind: kinds[side] ?? HIP_KINDS[side],
    })),
    pitch: SAMPLE_PITCH,
    overhang: SAMPLE_OVERHANG_MM,
    rakeOverhang: SAMPLE_RAKE_OVERHANG_MM,
    plateHeight: SAMPLE_PLATE_HEIGHT_MM,
    ...overrides,
  }
}

const SLIVER_LENGTH_MM = 1000
const SLIVER_HEIGHT_MM = 0.1

/** A roof too thin to have a face, built without the roof rules, as a loaded file can hold one. */
export function sampleRoofTooThinForAFace(): Roof {
  return sampleRoof(HIP_KINDS, {
    id: 'roof-thin',
    outline: [
      { id: 'a', start: { x: 0, y: 0 }, kind: 'gable' },
      { id: 'b', start: { x: SLIVER_LENGTH_MM, y: 0 }, kind: 'eave' },
      { id: 'c', start: { x: SLIVER_LENGTH_MM / 2, y: SLIVER_HEIGHT_MM }, kind: 'eave' },
    ],
    overhang: 0,
    rakeOverhang: 0,
  })
}

function isSamePoint(a: MaybeHeightPoint, b: MaybeHeightPoint): boolean {
  const sameHeight =
    a.height === undefined ||
    b.height === undefined ||
    Math.abs(a.height - b.height) <= LENGTH_TOLERANCE_MM
  return (
    sameHeight &&
    Math.abs(a.x - b.x) <= LENGTH_TOLERANCE_MM &&
    Math.abs(a.y - b.y) <= LENGTH_TOLERANCE_MM
  )
}

function isSameLine(a: PlanLine, b: PlanLine): boolean {
  return (
    (isSamePoint(a.from, b.from) && isSamePoint(a.to, b.to)) ||
    (isSamePoint(a.from, b.to) && isSamePoint(a.to, b.from))
  )
}

function isSameCollection<T>(
  actual: readonly T[],
  expected: readonly T[],
  isSame: (a: T, b: T) => boolean,
): boolean {
  if (actual.length !== expected.length) return false
  const unmatched = [...expected]
  for (const item of actual) {
    const at = unmatched.findIndex((candidate) => isSame(item, candidate))
    if (at < 0) return false
    unmatched.splice(at, 1)
  }
  return true
}

/** A sample roof with no `plateHeight` key, which `Partial<Roof>` cannot express. */
export function sampleRoofWithoutPlateHeight(
  kinds: Partial<Record<SampleSide, RoofEdgeKind>> = {},
  overrides: Partial<Omit<Roof, 'plateHeight'>> = {},
): Roof {
  const roof = sampleRoof(kinds, overrides)
  delete roof.plateHeight
  return roof
}

/** True when both lists hold the same points, in any order, within the length tolerance. */
export function isSamePointSet(
  actual: readonly MaybeHeightPoint[],
  expected: readonly MaybeHeightPoint[],
): boolean {
  return isSameCollection(actual, expected, isSamePoint)
}

/** True when both lists hold the same lines, in any order or direction, within the tolerance. */
export function isSameLineSet(actual: readonly PlanLine[], expected: readonly PlanLine[]): boolean {
  return isSameCollection(actual, expected, isSameLine)
}

/** The area a face covers in plan, in squared millimeters, whichever way it winds. */
export function planArea(corners: readonly Point[]): number {
  return Math.abs(polygonArea(corners))
}

const FULL_TURN_RAD = 2 * Math.PI
const SWEEP_DIGITS = 6

/** How far `corner` lies on the inner side of the chord from `before` to `after`; negative when convex. */
function depthInsideChord(before: Point, corner: Point, after: Point): number {
  const chord = { x: after.x - before.x, y: after.y - before.y }
  const length = Math.hypot(chord.x, chord.y)
  if (length === 0) return distance(before, corner)
  const side = chord.x * (corner.y - before.y) - chord.y * (corner.x - before.x)
  return side / length
}

function centroidOf(corners: readonly Point[]): Point {
  const sum = corners.reduce((total, { x, y }) => ({ x: total.x + x, y: total.y + y }), {
    x: 0,
    y: 0,
  })
  return { x: sum.x / corners.length, y: sum.y / corners.length }
}

/** The signed angle from the first corner to the second as seen from `center`, in (-pi, pi]. */
function stepAbout(center: Point, from: Point, to: Point): number {
  const a = { x: from.x - center.x, y: from.y - center.y }
  const b = { x: to.x - center.x, y: to.y - center.y }
  return Math.atan2(a.x * b.y - a.y * b.x, a.x * b.x + a.y * b.y)
}

/** The angle that the length tolerance subtends at the nearer of two corners as seen from `center`. */
function toleranceAngle(center: Point, from: Point, to: Point): number {
  return Math.atan2(LENGTH_TOLERANCE_MM, Math.min(distance(center, from), distance(center, to)))
}

/**
 * Expects a counterclockwise plan polygon that is convex within the length tolerance, with no edge
 * shorter than that tolerance. Clipping snaps corners to a grid finer than the tolerance, so a
 * corner shared with a neighbor may sit a hair inside the line through its neighbors; a corner
 * deeper than the tolerance, or a walk about the centroid that steps back or does not sweep one
 * full turn, is a real defect.
 */
export function expectWellShapedFace(corners: readonly Point[]): void {
  expect(corners.length).toBeGreaterThanOrEqual(MINIMUM_FACE_CORNERS)
  expect(polygonArea(corners)).toBeGreaterThan(0)
  const center = centroidOf(corners)
  let sweep = 0
  for (const [index, corner] of corners.entries()) {
    const before = corners[(index + corners.length - 1) % corners.length] ?? corner
    const after = corners[(index + 1) % corners.length] ?? corner
    expect(distance(corner, after)).toBeGreaterThanOrEqual(LENGTH_TOLERANCE_MM)
    expect(depthInsideChord(before, corner, after)).toBeLessThanOrEqual(LENGTH_TOLERANCE_MM)
    const step = stepAbout(center, corner, after)
    expect(step).toBeGreaterThanOrEqual(-toleranceAngle(center, corner, after))
    sweep += step
  }
  expect(sweep).toBeCloseTo(FULL_TURN_RAD, SWEEP_DIGITS)
}

/** The four corners of an axis-aligned rectangle, counterclockwise from its south-west corner. */
export function rectangle(southWest: Point, northEast: Point): Point[] {
  return [
    southWest,
    { x: northEast.x, y: southWest.y },
    northEast,
    { x: southWest.x, y: northEast.y },
  ]
}

/** The index of the corner furthest west, the furthest south of those when several tie. */
function lowestLeftIndex(corners: readonly Point[]): number {
  const order = corners
    .map((corner, index) => ({ corner, index }))
    .sort((a, b) => a.corner.x - b.corner.x || a.corner.y - b.corner.y)
  return order[0]?.index ?? 0
}

/** What a roof is, apart from its ids and which corner its outline starts at. */
export function shapeOf(roof: Roof) {
  const corners = roof.outline.map((edge) => edge.start)
  const first = lowestLeftIndex(corners)
  const turned = <T>(items: readonly T[]): T[] => [...items.slice(first), ...items.slice(0, first)]
  return {
    corners: turned(corners),
    kinds: turned(roof.outline.map((edge) => edge.kind)),
    pitch: roof.pitch,
    overhang: roof.overhang,
    rakeOverhang: roof.rakeOverhang,
  }
}
