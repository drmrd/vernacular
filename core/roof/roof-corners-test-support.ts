import { expect } from 'vitest'
import type { Point } from '../model/types'

const CLOSE_TOLERANCE = 1e-6

export function signedArea(corners: readonly Point[]): number {
  return (
    corners.reduce((sum, corner, index) => {
      const next = corners[(index + 1) % corners.length] ?? corner
      return sum + corner.x * next.y - next.x * corner.y
    }, 0) / 2
  )
}

export function expectSameCorners(actual: readonly Point[], expected: readonly Point[]): void {
  expect(actual).toHaveLength(expected.length)
  for (const corner of expected) {
    const match = actual.find(
      (candidate) =>
        Math.abs(candidate.x - corner.x) < CLOSE_TOLERANCE &&
        Math.abs(candidate.y - corner.y) < CLOSE_TOLERANCE,
    )
    expect(match, `a corner near ${corner.x}, ${corner.y}`).toBeDefined()
  }
}
