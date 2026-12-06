import { expect } from 'vitest'
import { distance } from '../geometry/point'
import { polygonArea } from '../geometry/polygon'
import { ANGLE_TOLERANCE_RAD, LENGTH_TOLERANCE_MM } from '../geometry/tolerance'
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

function turnSine(before: Point, corner: Point, after: Point): number {
  const incoming = { x: corner.x - before.x, y: corner.y - before.y }
  const outgoing = { x: after.x - corner.x, y: after.y - corner.y }
  const scale = Math.hypot(incoming.x, incoming.y) * Math.hypot(outgoing.x, outgoing.y)
  return scale === 0 ? 0 : (incoming.x * outgoing.y - incoming.y * outgoing.x) / scale
}

/** Expects a counterclockwise, convex plan polygon with no edge shorter than the length tolerance. */
export function expectWellShapedFace(corners: readonly Point[]): void {
  expect(corners.length).toBeGreaterThanOrEqual(MINIMUM_FACE_CORNERS)
  expect(polygonArea(corners)).toBeGreaterThan(0)
  for (const [index, corner] of corners.entries()) {
    const before = corners[(index + corners.length - 1) % corners.length] ?? corner
    const after = corners[(index + 1) % corners.length] ?? corner
    expect(distance(corner, after)).toBeGreaterThanOrEqual(LENGTH_TOLERANCE_MM)
    expect(turnSine(before, corner, after)).toBeGreaterThanOrEqual(-ANGLE_TOLERANCE_RAD)
  }
}
