import { expect } from 'vitest'
import type { Point, Project } from '../model/types'
import { joinedRoofLines } from './joined-roof-lines'
import { placedOf, VERTEX_TOLERANCE_MM } from './joined-roof-samples-test-support'
import { placedRoofBodies } from './placed-roof-bodies'
import type { RoofLine, RoofLineKind } from './roof-lines'
import { roofLines } from './roof-lines'
import { distanceToSegment } from './roof-face-test-support'
import { isSameLineSet, type PlanLine } from './roof-samples-test-support'
import { othersOf } from './visible-roof-faces-test-support'
import { visibleRoofFaces } from './visible-roof-faces'

const ALL_LINE_KINDS = {
  eave: true,
  rake: true,
  abutment: true,
  ridge: true,
  hip: true,
  valley: true,
  break: true,
  gutter: true,
} satisfies Record<RoofLineKind, true>

const LINE_KINDS = Object.keys(ALL_LINE_KINDS) as readonly RoofLineKind[]

/** How many decimals a plan length of a line is compared to. */
export const LENGTH_DIGITS = 1

/** The lines of the roof with the given id among the other bodies of the project. */
export function joinedLinesOf(project: Pick<Project, 'floors'>, roofId: string): RoofLine[] {
  const placed = placedOf(project, roofId)
  const others = othersOf(placedRoofBodies(project), placed)
  return joinedRoofLines(placed, others, visibleRoofFaces(placed, others))
}

/** The lines of the given kind. */
export function ofKind(lines: readonly RoofLine[], kind: RoofLineKind): RoofLine[] {
  return lines.filter((line) => line.kind === kind)
}

/** A line from one point to another, each given as x, y, and height. */
export function between(
  from: [x: number, y: number, height: number],
  to: [x: number, y: number, height: number],
): PlanLine {
  return {
    from: { x: from[0], y: from[1], height: from[2] },
    to: { x: to[0], y: to[1], height: to[2] },
  }
}

/** The length of the line in plan. */
export function planLength({ from, to }: PlanLine): number {
  return Math.hypot(to.x - from.x, to.y - from.y)
}

/** Whether the lines include one that matches the expected line in either direction. */
export function hasLine(lines: readonly RoofLine[], expected: PlanLine): boolean {
  return lines.some((line) => isSameLineSet([line], [expected]))
}

/** Expects each kind of line to be the same set, in any order and direction. */
export function expectSameLinesByKind(
  actual: readonly RoofLine[],
  expected: readonly RoofLine[],
): void {
  expect(actual).toHaveLength(expected.length)
  for (const kind of LINE_KINDS) {
    expect(isSameLineSet(ofKind(actual, kind), ofKind(expected, kind)), `the ${kind} lines`).toBe(
      true,
    )
  }
}

/** Expects the body, with no others, to give the lines `roofLines` gives. */
export function expectLinesOfAlone(project: Pick<Project, 'floors'>, roofId: string): void {
  const placed = placedOf(project, roofId)
  const faces = visibleRoofFaces(placed, [])

  expectSameLinesByKind(joinedRoofLines(placed, [], faces), roofLines(placed.body))
}

/** Expects the body, among the other bodies of the project, to give the lines `roofLines` gives. */
export function expectLinesAmongOthersAsAlone(
  project: Pick<Project, 'floors'>,
  roofId: string,
): void {
  expectSameLinesByKind(joinedLinesOf(project, roofId), roofLines(placedOf(project, roofId).body))
}

/** Whether a line of the given kind passes within a millimeter of the point in plan. */
export function hasLineThrough(
  lines: readonly RoofLine[],
  kind: RoofLineKind,
  point: Point,
): boolean {
  return ofKind(lines, kind).some(
    ({ from, to }) => distanceToSegment(point, from, to) <= VERTEX_TOLERANCE_MM,
  )
}
