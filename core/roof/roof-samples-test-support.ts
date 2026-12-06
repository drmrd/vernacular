import { LENGTH_TOLERANCE_MM } from '../geometry/tolerance'
import type { Roof, RoofEdgeKind } from '../model/roof'
import type { Point } from '../model/types'

export type SampleSide = 'south' | 'east' | 'north' | 'west'

export interface PlanLine {
  start: Point
  end: Point
}

const SAMPLE_CORNERS: Record<SampleSide, Point> = {
  south: { x: 0, y: 0 },
  east: { x: 10000, y: 0 },
  north: { x: 10000, y: 6000 },
  west: { x: 0, y: 6000 },
}
const SIDES: readonly SampleSide[] = ['south', 'east', 'north', 'west']
const HIP_KINDS: Record<SampleSide, RoofEdgeKind> = {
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
      start: { ...SAMPLE_CORNERS[side] },
      kind: kinds[side] ?? HIP_KINDS[side],
    })),
    pitch: SAMPLE_PITCH,
    overhang: SAMPLE_OVERHANG_MM,
    rakeOverhang: SAMPLE_RAKE_OVERHANG_MM,
    plateHeight: SAMPLE_PLATE_HEIGHT_MM,
    ...overrides,
  }
}

function isSamePoint(a: Point, b: Point): boolean {
  return Math.abs(a.x - b.x) <= LENGTH_TOLERANCE_MM && Math.abs(a.y - b.y) <= LENGTH_TOLERANCE_MM
}

function isSameLine(a: PlanLine, b: PlanLine): boolean {
  return (
    (isSamePoint(a.start, b.start) && isSamePoint(a.end, b.end)) ||
    (isSamePoint(a.start, b.end) && isSamePoint(a.end, b.start))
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

/** True when both lists hold the same points, in any order, within the length tolerance. */
export function isSamePointSet(actual: readonly Point[], expected: readonly Point[]): boolean {
  return isSameCollection(actual, expected, isSamePoint)
}

/** True when both lists hold the same lines, in any order or direction, within the tolerance. */
export function isSameLineSet(actual: readonly PlanLine[], expected: readonly PlanLine[]): boolean {
  return isSameCollection(actual, expected, isSameLine)
}
