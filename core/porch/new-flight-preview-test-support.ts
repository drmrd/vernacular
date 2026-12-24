import { expect } from 'vitest'
import { midpoint } from '../geometry/point'
import type { Point } from '../model/types'
import type { PorchFlight } from './porch-steps'

const POINT_TOLERANCE_MM = 1

/** The value, or a thrown error that names what the test expected. */
export function defined<T>(value: T | undefined, what: string): T {
  if (value === undefined) throw new Error(`Expected ${what}`)
  return value
}

export function expectPointNear(actual: Point | undefined, expected: Point): void {
  const point = defined(actual, `a point near ${expected.x}, ${expected.y}`)
  expect(Math.abs(point.x - expected.x)).toBeLessThanOrEqual(POINT_TOLERANCE_MM)
  expect(Math.abs(point.y - expected.y)).toBeLessThanOrEqual(POINT_TOLERANCE_MM)
}

export function expectPointsNear(actual: readonly Point[], expected: readonly Point[]): void {
  expect(actual).toHaveLength(expected.length)
  expected.forEach((point, index) => expectPointNear(actual[index], point))
}

/** The middle of the outer edge of the lowest tread: the far corners of the last tread. */
export function lowestTreadFoot(flight: Pick<PorchFlight, 'treads'>): Point {
  const corners = defined(flight.treads.at(-1), 'a flight with a tread').corners
  return midpoint(
    defined(corners[1], 'a far corner on the edge-start side'),
    defined(corners[2], 'a far corner on the edge-end side'),
  )
}

/** The flight with its random id blanked, so two flights can be compared. */
export function withoutStepsId<T extends { readonly stepsId: string }>(flight: T): T {
  return { ...flight, stepsId: '' }
}
