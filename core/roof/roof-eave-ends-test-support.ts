import { expect } from 'vitest'
import { LENGTH_TOLERANCE_MM } from '../geometry/tolerance'
import { turnedPoint } from './joined-roof-gutter-runs-test-support'
import type { RoofPoint } from './roof-body'
import type { RoofEaveEnd, RoofEaveEndCorners } from './roof-eaves'

export type ExpectedEnd = Pick<RoofEaveEnd, 'edgeId' | 'kind'> & { corners: readonly RoofPoint[] }

function isSameCorner(a: RoofPoint, b: RoofPoint): boolean {
  return [a.x - b.x, a.y - b.y, a.height - b.height].every(
    (gap) => Math.abs(gap) <= LENGTH_TOLERANCE_MM,
  )
}

/** Whether both loops run through the same corners in the same direction, from any first corner. */
function isSameLoop(actual: readonly RoofPoint[], expected: readonly RoofPoint[]): boolean {
  return expected.some((_, offset) =>
    actual.every((corner, index) =>
      isSameCorner(corner, expected[(index + offset) % expected.length]!),
    ),
  )
}

/** Expects these ends and no others, in any order, each with its corners in the given winding. */
export function expectEaveEnds(
  actual: readonly RoofEaveEnd[],
  expected: readonly ExpectedEnd[],
): void {
  expect(actual, JSON.stringify(actual)).toHaveLength(expected.length)
  for (const wanted of expected) {
    const matches = actual.filter(
      (end) =>
        end.edgeId === wanted.edgeId &&
        end.kind === wanted.kind &&
        isSameLoop(end.corners, wanted.corners),
    )
    expect(
      matches,
      `${wanted.kind} on ${wanted.edgeId} at ${JSON.stringify(wanted.corners)}`,
    ).toHaveLength(1)
  }
}

/** The ends of a building turned by `degrees`, turned back to compare them with the unturned one. */
export function turnedBack(ends: readonly RoofEaveEnd[], degrees: number): RoofEaveEnd[] {
  return ends.map((end) => ({
    ...end,
    corners: end.corners.map((corner) => ({
      ...turnedPoint(corner, -degrees),
      height: corner.height,
    })) as unknown as RoofEaveEndCorners,
  }))
}
