import { describe, expect, it } from 'vitest'
import { dot } from '../geometry/vector'
import type { Point } from '../model/types'
import { type EavePlane, eavePlaneHeightAt, eavePlanes, roofBody } from './roof-body'
import { halfPlaneBelow } from './keyed-region-clip'
import { sampleRoof } from './roof-samples-test-support'

const FLOOR = { defaultCeilingHeight: 2438 }
const PLATE_HEIGHT_MM = 2700
const LOWER_PITCH = 2
const UPPER_PITCH = 0.5
const BREAK_HEIGHT_MM = 2000
const BREAK_LINE_Y_MM = 1000
const INWARD: Point = { x: 0, y: 1 }

const body = roofBody(sampleRoof({}, { pitch: LOWER_PITCH, plateHeight: PLATE_HEIGHT_MM }), FLOOR)

const lowerPlane: EavePlane = {
  edgeId: 'south',
  origin: { x: 0, y: 0 },
  inward: INWARD,
  pitch: LOWER_PITCH,
  rise: 0,
}

function upperPlane(pitch: number): EavePlane {
  return {
    edgeId: 'south',
    origin: { x: 0, y: BREAK_LINE_Y_MM },
    inward: INWARD,
    pitch,
    rise: BREAK_HEIGHT_MM,
    tier: 1,
  }
}

function isBelow(plane: EavePlane, other: EavePlane, point: Point): boolean {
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

    expect(
      [half.normal.x, half.normal.y, half.offset, opposite.normal.x, opposite.normal.y].every(
        Number.isFinite,
      ),
    ).toBe(true)
    expect(Number.isFinite(opposite.offset)).toBe(true)
    expect(isBelow(lowerPlane, nearlyLevel, { x: 0, y: BREAK_LINE_Y_MM - 1 })).toBe(true)
    expect(isBelow(lowerPlane, nearlyLevel, { x: 0, y: BREAK_LINE_Y_MM + 1 })).toBe(false)
    expect(Number.isFinite(eavePlaneHeightAt(body, nearlyLevel, { x: 0, y: 5000 }))).toBe(true)
  })
})

describe('eavePlanes', () => {
  it("gives every plane the roof's pitch and a rise of 0", () => {
    const roof = sampleRoof({}, { pitch: LOWER_PITCH })

    for (const plane of eavePlanes(roof)) {
      expect(plane).toMatchObject({ pitch: LOWER_PITCH, rise: 0 })
    }
  })

  it('leaves the tier out of a lower plane', () => {
    expect(eavePlanes(sampleRoof()).every((plane) => !('tier' in plane))).toBe(true)
  })

  it('gives the same crease bits as the equal-pitch formula for every pair of hip planes', () => {
    const planes = eavePlanes(sampleRoof())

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
