import { describe, expect, it } from 'vitest'
import { dot } from '../geometry/vector'
import type { Point } from '../model/types'
import { type RoofBodyPlane, eavePlaneHeightAt, eavePlanes, roofBody } from './roof-body'
import { halfPlaneBelow } from './keyed-region-clip'
import { sampleRoof } from './roof-samples-test-support'

const FLOOR = { defaultCeilingHeight: 2438 }
const PLATE_HEIGHT_MM = 2700
const LOWER_PITCH = 2
const UPPER_PITCH = 0.5
const BREAK_HEIGHT_MM = 2000
const BREAK_LINE_Y_MM = 1000
const HIP_EAVE_COUNT = 4
const INWARD: Point = { x: 0, y: 1 }

const body = roofBody(sampleRoof({}, { pitch: LOWER_PITCH, plateHeight: PLATE_HEIGHT_MM }), FLOOR)

const lowerPlane: RoofBodyPlane = {
  edgeId: 'south',
  origin: { x: 0, y: 0 },
  inward: INWARD,
  pitch: LOWER_PITCH,
  rise: 0,
}

function upperPlane(pitch: number): RoofBodyPlane {
  return {
    edgeId: 'south',
    origin: { x: 0, y: BREAK_LINE_Y_MM },
    inward: INWARD,
    pitch,
    rise: BREAK_HEIGHT_MM,
    tier: 1,
  }
}

function isBelow(plane: RoofBodyPlane, other: RoofBodyPlane, point: Point): boolean {
  const { normal, offset } = halfPlaneBelow(plane, other)
  return dot(point, normal) >= offset
}

describe('eavePlaneHeightAt', () => {
  it("is the plate height plus the plane's pitch times the distance inward for a lower plane", () => {
    expect(eavePlaneHeightAt(body, lowerPlane, { x: 0, y: 500 })).toBe(PLATE_HEIGHT_MM + 1000)
  })

  it("adds the plane's rise and uses the plane's own pitch for an upper plane", () => {
    expect(eavePlaneHeightAt(body, upperPlane(UPPER_PITCH), { x: 0, y: 500 })).toBe(
      PLATE_HEIGHT_MM + BREAK_HEIGHT_MM - 250,
    )
  })

  it('is the plate height plus the rise at the origin line of an upper plane', () => {
    expect(eavePlaneHeightAt(body, upperPlane(UPPER_PITCH), { x: 300, y: BREAK_LINE_Y_MM })).toBe(
      PLATE_HEIGHT_MM + BREAK_HEIGHT_MM,
    )
  })
})

describe('halfPlaneBelow for planes of different pitch and rise', () => {
  it('holds the points on the lower plane side of the line where the two planes are level', () => {
    const upper = upperPlane(UPPER_PITCH)

    expect(isBelow(lowerPlane, upper, { x: 0, y: BREAK_LINE_Y_MM - 1 })).toBe(true)
    expect(isBelow(lowerPlane, upper, { x: 0, y: BREAK_LINE_Y_MM + 1 })).toBe(false)
    expect(isBelow(lowerPlane, upper, { x: 5000, y: BREAK_LINE_Y_MM - 1 })).toBe(true)
    expect(isBelow(lowerPlane, upper, { x: 5000, y: BREAK_LINE_Y_MM + 1 })).toBe(false)
  })

  it('holds the opposite side when the planes are asked in the other order', () => {
    const upper = upperPlane(UPPER_PITCH)

    expect(isBelow(upper, lowerPlane, { x: 0, y: BREAK_LINE_Y_MM - 1 })).toBe(false)
    expect(isBelow(upper, lowerPlane, { x: 0, y: BREAK_LINE_Y_MM + 1 })).toBe(true)
  })

  it('keeps the same crease and finite numbers for a tiny positive pitch above the break', () => {
    const nearlyLevel = upperPlane(1e-12)
    const half = halfPlaneBelow(lowerPlane, nearlyLevel)
    const opposite = halfPlaneBelow(nearlyLevel, lowerPlane)

    const values = [half.normal.x, half.normal.y, half.offset]
    values.push(opposite.normal.x, opposite.normal.y, opposite.offset)
    expect(values.filter((value) => !Number.isFinite(value))).toEqual([])
    expect(isBelow(lowerPlane, nearlyLevel, { x: 0, y: BREAK_LINE_Y_MM - 1 })).toBe(true)
    expect(isBelow(lowerPlane, nearlyLevel, { x: 0, y: BREAK_LINE_Y_MM + 1 })).toBe(false)
    expect(Number.isFinite(eavePlaneHeightAt(body, nearlyLevel, { x: 0, y: 5000 }))).toBe(true)
  })
})

describe('halfPlaneBelow for planes of different pitch that face along x or diagonally', () => {
  function pairFacing(inward: Point, breakOrigin: Point) {
    return {
      lower: { ...lowerPlane, inward },
      upper: { ...upperPlane(UPPER_PITCH), inward, origin: breakOrigin },
    }
  }

  it('holds the lower plane side of the crease for planes that face along the x axis', () => {
    const { lower, upper } = pairFacing({ x: 1, y: 0 }, { x: BREAK_LINE_Y_MM, y: 0 })

    expect(isBelow(lower, upper, { x: BREAK_LINE_Y_MM - 1, y: 0 })).toBe(true)
    expect(isBelow(lower, upper, { x: BREAK_LINE_Y_MM + 1, y: 0 })).toBe(false)
    expect(isBelow(lower, upper, { x: BREAK_LINE_Y_MM - 1, y: 5000 })).toBe(true)
    expect(isBelow(lower, upper, { x: BREAK_LINE_Y_MM + 1, y: 5000 })).toBe(false)
    expect(isBelow(upper, lower, { x: BREAK_LINE_Y_MM - 1, y: 0 })).toBe(false)
    expect(isBelow(upper, lower, { x: BREAK_LINE_Y_MM + 1, y: 0 })).toBe(true)
  })

  it('holds the lower plane side of the crease for planes that face diagonally', () => {
    const inward = { x: 0.6, y: 0.8 }
    const { lower, upper } = pairFacing(inward, { x: 600, y: 800 })
    const alongCrease = { x: -0.8, y: 0.6 }
    const pointAt = (distanceInward: number, distanceAlong: number): Point => ({
      x: 600 + inward.x * distanceInward + alongCrease.x * distanceAlong,
      y: 800 + inward.y * distanceInward + alongCrease.y * distanceAlong,
    })

    for (const distanceAlong of [0, 5000, -5000]) {
      expect(isBelow(lower, upper, pointAt(-1, distanceAlong))).toBe(true)
      expect(isBelow(lower, upper, pointAt(1, distanceAlong))).toBe(false)
      expect(isBelow(upper, lower, pointAt(-1, distanceAlong))).toBe(false)
      expect(isBelow(upper, lower, pointAt(1, distanceAlong))).toBe(true)
    }
  })
})

describe('halfPlaneBelow for an upper pitch far below the lower pitch', () => {
  const TINY_PITCHES = [1e-150, 1e-306, 1e-310]

  function numbersOf(plane: RoofBodyPlane, other: RoofBodyPlane): number[] {
    const { normal, offset } = halfPlaneBelow(plane, other)
    return [normal.x, normal.y, offset]
  }

  it.each(TINY_PITCHES)('gives finite numbers for the crease at an upper pitch of %s', (pitch) => {
    const upper = upperPlane(pitch)

    expect(numbersOf(lowerPlane, upper).filter((value) => !Number.isFinite(value))).toEqual([])
    expect(numbersOf(upper, lowerPlane).filter((value) => !Number.isFinite(value))).toEqual([])
  })

  it.each(TINY_PITCHES)(
    'keeps the crease on the line where the planes are level at %s',
    (pitch) => {
      const upper = upperPlane(pitch)

      expect(isBelow(lowerPlane, upper, { x: 0, y: BREAK_LINE_Y_MM - 1 })).toBe(true)
      expect(isBelow(lowerPlane, upper, { x: 0, y: BREAK_LINE_Y_MM + 1 })).toBe(false)
      expect(isBelow(upper, lowerPlane, { x: 0, y: BREAK_LINE_Y_MM - 1 })).toBe(false)
      expect(isBelow(upper, lowerPlane, { x: 0, y: BREAK_LINE_Y_MM + 1 })).toBe(true)
    },
  )

  it('gives the same crease bits as the equal-pitch formula for two upper planes of one pitch', () => {
    const near = upperPlane(UPPER_PITCH)
    const far: RoofBodyPlane = { ...near, inward: { x: 0, y: -1 }, origin: { x: 0, y: 4000 } }

    expect(halfPlaneBelow(near, far)).toStrictEqual({
      normal: { x: far.inward.x - near.inward.x, y: far.inward.y - near.inward.y },
      offset: dot(far.origin, far.inward) - dot(near.origin, near.inward),
    })
  })
})

describe('halfPlaneBelow for two sloped planes of different pitch', () => {
  it('gives the crease with the lower pitch scaled against the larger pitch, lower plane first', () => {
    // scale 2: ratios 1 and 0.25; offset 0.25 * 1000 - 0 - 2000 / 2 = -750
    expect(halfPlaneBelow(lowerPlane, upperPlane(UPPER_PITCH))).toStrictEqual({
      normal: { x: 0, y: -0.75 },
      offset: -750,
    })
  })

  it('gives the crease with the lower pitch scaled against the larger pitch, upper plane first', () => {
    // scale 2: ratios 0.25 and 1; offset 0 - 0.25 * 1000 - (0 - 2000) / 2 = 750
    expect(halfPlaneBelow(upperPlane(UPPER_PITCH), lowerPlane)).toStrictEqual({
      normal: { x: 0, y: 0.75 },
      offset: 750,
    })
  })
})

describe('eavePlanes', () => {
  it("gives every plane the roof's pitch and a rise of 0", () => {
    const planes = eavePlanes(sampleRoof({}, { pitch: LOWER_PITCH }))

    expect(planes).toHaveLength(HIP_EAVE_COUNT)
    for (const plane of planes) {
      expect(plane).toMatchObject({ pitch: LOWER_PITCH, rise: 0 })
    }
  })

  it('leaves the tier out of a lower plane', () => {
    const planes = eavePlanes(sampleRoof())

    expect(planes).toHaveLength(HIP_EAVE_COUNT)
    expect(planes.every((plane) => !('tier' in plane))).toBe(true)
  })

  it('gives the same crease bits as the equal-pitch formula for every pair of hip planes', () => {
    const planes = eavePlanes(sampleRoof())

    expect(planes).toHaveLength(HIP_EAVE_COUNT)
    for (const plane of planes) {
      for (const other of planes) {
        expect(halfPlaneBelow(plane, other)).toStrictEqual({
          normal: {
            x: other.inward.x - plane.inward.x,
            y: other.inward.y - plane.inward.y,
          },
          offset: dot(other.origin, other.inward) - dot(plane.origin, plane.inward),
        })
      }
    }
  })
})
