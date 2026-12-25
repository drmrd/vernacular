import { expect } from 'vitest'
import { LENGTH_TOLERANCE_MM } from '../geometry/tolerance'
import type { RoofPoint } from './roof-body'
import type { RoofEaveEnd } from './roof-eaves'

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
