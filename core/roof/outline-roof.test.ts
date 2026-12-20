import { describe, expect, it } from 'vitest'
import type { Point } from '../model/types'
import type { RoofStartingValues } from './cover-story'
import { outlineRoof } from './outline-roof'
import { SAMPLE_OVERHANG_MM, SAMPLE_PITCH } from './roof-samples-test-support'

const VALUES: RoofStartingValues = { pitch: SAMPLE_PITCH, overhang: SAMPLE_OVERHANG_MM }
const CLOSE_DIGITS = 6
const BAY_SIDES = 4
const TRIANGLE_SIDES = 3

function at(x: number, y: number): Point {
  return { x, y }
}

// The canted bay trapezoid drawn on the outer faces: back left, front left, front right, back
// right, which runs counterclockwise.
const BAY_COUNTERCLOCKWISE = [at(1800, -100), at(2400, -700), at(3600, -700), at(4200, -100)]
const BAY_CLOCKWISE = [...BAY_COUNTERCLOCKWISE].reverse()
const FRONT_SIDE_MIDDLE = at(3000, -700)
const TRIANGLE = [at(0, 0), at(6000, 0), at(3000, 4000)]

function signedArea(corners: readonly Point[]): number {
  return (
    corners.reduce((sum, corner, index) => {
      const next = corners[(index + 1) % corners.length] ?? corner
      return sum + corner.x * next.y - next.x * corner.y
    }, 0) / 2
  )
}

function cornersOfRoofOn(corners: readonly Point[]): Point[] {
  const result = outlineRoof(corners, VALUES)
  if (!('roof' in result)) throw new Error(`Expected a roof but got ${result.refusal}`)
  return result.roof.outline.map((edge) => edge.start)
}

function expectSameCorners(actual: readonly Point[], expected: readonly Point[]): void {
  expect(actual).toHaveLength(expected.length)
  for (const corner of expected) {
    const match = actual.find(
      (candidate) =>
        Math.abs(candidate.x - corner.x) < 10 ** -CLOSE_DIGITS &&
        Math.abs(candidate.y - corner.y) < 10 ** -CLOSE_DIGITS,
    )
    expect(match, `a corner near ${corner.x}, ${corner.y}`).toBeDefined()
  }
}

describe('a hip roof on convex outline corners', () => {
  it.each([
    ['counterclockwise', BAY_COUNTERCLOCKWISE],
    ['clockwise', BAY_CLOCKWISE],
  ])('gives a hip roof of four eaves on corners drawn %s', (_winding, corners) => {
    const result = outlineRoof(corners, VALUES)

    if (!('roof' in result)) throw new Error(`Expected a roof but got ${result.refusal}`)
    const outline = result.roof.outline
    expect(outline).toHaveLength(BAY_SIDES)
    expect(outline.every((edge) => edge.kind === 'eave')).toBe(true)
    expect(result.roof.pitch).toBe(VALUES.pitch)
    expect(result.roof.overhang).toBe(VALUES.overhang)
    expectSameCorners(
      outline.map((edge) => edge.start),
      BAY_COUNTERCLOCKWISE,
    )
    expect(signedArea(outline.map((edge) => edge.start))).toBeGreaterThan(0)
  })

  it('gives a hip roof of three eaves on a triangle', () => {
    const result = outlineRoof(TRIANGLE, VALUES)

    if (!('roof' in result)) throw new Error(`Expected a roof but got ${result.refusal}`)
    expect(result.roof.outline).toHaveLength(TRIANGLE_SIDES)
    expect(result.roof.outline.every((edge) => edge.kind === 'eave')).toBe(true)
    expectSameCorners(
      result.roof.outline.map((edge) => edge.start),
      TRIANGLE,
    )
  })

  it('drops a first corner repeated at the end', () => {
    const corners = [...BAY_COUNTERCLOCKWISE, BAY_COUNTERCLOCKWISE[0] ?? at(0, 0)]

    expectSameCorners(cornersOfRoofOn(corners), BAY_COUNTERCLOCKWISE)
  })

  it('drops a corner in the middle of a side', () => {
    const [backLeft, frontLeft, frontRight, backRight] = BAY_COUNTERCLOCKWISE
    const corners = [backLeft, frontLeft, FRONT_SIDE_MIDDLE, frontRight, backRight].filter(
      (corner): corner is Point => corner !== undefined,
    )

    expectSameCorners(cornersOfRoofOn(corners), BAY_COUNTERCLOCKWISE)
  })
})
