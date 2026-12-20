import { describe, expect, it } from 'vitest'
import { SUPPORTED_EXTENT_MM } from '../geometry/tolerance'
import type { Point } from '../model/types'
import type { RoofStartingValues } from './cover-story'
import { outlineRoof, type OutlineRoofRefusal } from './outline-roof'
import { expectSameCorners, signedArea } from './roof-corners-test-support'
import { MAXIMUM_ROOF_OVERHANG_MM, MAXIMUM_ROOF_PITCH } from './roof-rules'
import { SAMPLE_OVERHANG_MM, SAMPLE_PITCH } from './roof-samples-test-support'

const VALUES: RoofStartingValues = { pitch: SAMPLE_PITCH, overhang: SAMPLE_OVERHANG_MM }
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

function cornersOfRoofOn(corners: readonly Point[]): Point[] {
  const result = outlineRoof(corners, VALUES)
  if (!('roof' in result)) throw new Error(`Expected a roof but got ${result.refusal}`)
  return result.roof.outline.map((edge) => edge.start)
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

function refusalOf(
  corners: readonly Point[],
  values: RoofStartingValues = VALUES,
): OutlineRoofRefusal | undefined {
  const result = outlineRoof(corners, values)
  return 'refusal' in result ? result.refusal : undefined
}

const ORDINARY_RECTANGLE = [at(0, 0), at(6000, 0), at(6000, 4000), at(0, 4000)]
const FAR_MM = 2 * SUPPORTED_EXTENT_MM
// The trapezoid with a corner drawn past the front side and clicked back.
const BAY_DOUBLED_BACK = [
  at(1800, -100),
  at(2400, -700),
  at(3600, -700),
  FRONT_SIDE_MIDDLE,
  at(4200, -100),
]

describe('corners that are refused', () => {
  it.each([
    ['two corners', [at(0, 0), at(6000, 0)]],
    ['three corners of which one repeats', [at(0, 0), at(6000, 0), at(6000, 0)]],
    ['four in-line corners', [at(0, 0), at(2000, 0), at(4000, 0), at(6000, 0)]],
    ['one point repeated', [at(500, 500), at(500, 500), at(500, 500), at(500, 500)]],
  ])('gives too few corners for %s', (_label, corners) => {
    expect(refusalOf(corners)).toBe('too-few-corners')
  })

  it.each([
    [
      'an L of six corners',
      [at(0, 0), at(6000, 0), at(6000, 3000), at(3000, 3000), at(3000, 6000), at(0, 6000)],
    ],
    ['a bow tie of four corners', [at(0, 0), at(6000, 6000), at(6000, 0), at(0, 6000)]],
    ['corners that double back past a side', BAY_DOUBLED_BACK],
    [
      'corners that run out along a line and back',
      [at(0, 0), at(3000, 0), at(1000, 0), at(4000, 0)],
    ],
  ])('gives corners turning inward for %s', (_label, corners) => {
    expect(refusalOf(corners)).toBe('turns-inward')
  })

  it.each([
    ['a pitch above the maximum', { pitch: MAXIMUM_ROOF_PITCH + 1, overhang: SAMPLE_OVERHANG_MM }],
    [
      'an overhang above the maximum',
      { pitch: SAMPLE_PITCH, overhang: MAXIMUM_ROOF_OVERHANG_MM + 1 },
    ],
  ])('gives a roof the rules refuse for %s', (_label, values) => {
    expect(refusalOf(ORDINARY_RECTANGLE, values)).toBe('roof-rule')
  })

  it('gives corners turning inward before a roof the rules refuse', () => {
    const corners = [
      at(0, 0),
      at(6000, 0),
      at(6000, 3000),
      at(3000, 3000),
      at(3000, 6000),
      at(0, 6000),
    ]
    const values = { pitch: MAXIMUM_ROOF_PITCH + 1, overhang: SAMPLE_OVERHANG_MM }

    expect(refusalOf(corners, values)).toBe('turns-inward')
  })

  it('gives a roof the rules refuse for a rectangle beyond the supported extent', () => {
    const corners = [at(0, 0), at(FAR_MM, 0), at(FAR_MM, 6000), at(0, 6000)]

    expect(refusalOf(corners)).toBe('roof-rule')
  })
})

describe('corners closer than the shortest roof edge', () => {
  it('drops an in-line corner left between two corners after a close one is merged away', () => {
    // (1,0) is exactly 1 mm from (0,0) and stays. (0.5,0.5) is 0.71 mm from (1,0) and goes. Then
    // (1,0) lies on the line between (0,0) and (6000,0) and goes as an in-line corner.
    const corners = [at(0, 0), at(1, 0), at(0.5, 0.5), at(6000, 0), at(3000, 4000)]

    const eaves = cornersOfRoofOn(corners)

    expect(eaves).toHaveLength(TRIANGLE_SIDES)
    expect(eaves).toContainEqual(at(6000, 0))
    expect(eaves).toContainEqual(at(3000, 4000))
  })

  it('compares each corner with the last corner kept and not with the one drawn before it', () => {
    // (0.9,0) merges into (0,0). (-0.5,0) is 1.4 mm from (0.9,0) but 0.5 mm from (0,0), so it
    // merges too. Compared with the corner drawn before it, it would stay and turn inward.
    const corners = [at(0, 0), at(0.9, 0), at(-0.5, 0), at(6000, 0), at(3000, 4000)]

    expectSameCorners(cornersOfRoofOn(corners), TRIANGLE)
  })

  it('merges every trailing corner that closes onto the first, not only the last', () => {
    // Both trailing corners are within 1 mm of the first but 1.2 mm from each other.
    const corners = [at(0, 0), at(6000, 0), at(3000, 4000), at(0.6, 0), at(-0.6, 0)]

    expectSameCorners(cornersOfRoofOn(corners), TRIANGLE)
  })

  it('merges a repeat half a millimeter from its neighbor', () => {
    const corners = [at(0, 0), at(6000, 0), at(6000.5, 0), at(3000, 4000)]

    expect(cornersOfRoofOn(corners)).toHaveLength(TRIANGLE_SIDES)
  })

  it('keeps both ends of an edge of exactly one millimeter', () => {
    const corners = [at(0, 0), at(6000, 0), at(6000, 1), at(3000, 4000)]

    expectSameCorners(cornersOfRoofOn(corners), corners)
  })
})

describe('corners with a coordinate that is not a finite number', () => {
  it.each([
    ['not a number in both coordinates', at(Number.NaN, Number.NaN)],
    ['not a number in one coordinate', at(Number.NaN, 2000)],
    ['infinite in one coordinate', at(Number.POSITIVE_INFINITY, 2000)],
  ])('gives a roof the rules refuse for a corner %s', (_label, corner) => {
    const corners = [at(0, 0), at(6000, 0), corner, at(6000, 4000), at(0, 4000)]

    expect(refusalOf(corners)).toBe('roof-rule')
  })

  it('refuses before counting the corners', () => {
    expect(refusalOf([at(0, 0), at(Number.NaN, 0)])).toBe('roof-rule')
  })
})
