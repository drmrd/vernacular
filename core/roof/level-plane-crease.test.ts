import { describe, expect, it } from 'vitest'
import { dot } from '../geometry/vector'
import type { Point } from '../model/types'
import { type RoofBodyPlane, eavePlaneHeightAt, roofBody } from './roof-body'
import { halfPlaneBelow } from './keyed-region-clip'
import { sampleRoof } from './roof-samples-test-support'

const FLOOR = { defaultCeilingHeight: 2438 }
const PLATE_HEIGHT_MM = 2700
const SLOPED_PITCH = 2
const DECK_RISE_MM = 2000
const HIGHER_DECK_RISE_MM = 3000
const CREASE_DISTANCE_MM = 1000
const AWAY_MM = 5000

const body = roofBody(sampleRoof({}, { pitch: SLOPED_PITCH, plateHeight: PLATE_HEIGHT_MM }), FLOOR)

function levelPlane(rise: number): RoofBodyPlane {
  return {
    edgeId: 'south',
    origin: { x: 0, y: 0 },
    inward: { x: 0, y: 1 },
    pitch: 0,
    rise,
    tier: 1,
  }
}

function slopedPlane(inward: Point): RoofBodyPlane {
  return { edgeId: 'south', origin: { x: 0, y: 0 }, inward, pitch: SLOPED_PITCH, rise: 0 }
}

function isBelow(plane: RoofBodyPlane, other: RoofBodyPlane, point: Point): boolean {
  const { normal, offset } = halfPlaneBelow(plane, other)
  return dot(point, normal) >= offset
}

function numbersOf(plane: RoofBodyPlane, other: RoofBodyPlane): number[] {
  const { normal, offset } = halfPlaneBelow(plane, other)
  return [normal.x, normal.y, offset]
}

const SAMPLE_POINTS: Point[] = [
  { x: 0, y: 0 },
  { x: AWAY_MM, y: -AWAY_MM },
  { x: -AWAY_MM, y: AWAY_MM },
  { x: 123456, y: 654321 },
]

describe('eavePlaneHeightAt for a level plane', () => {
  it('is the plate height plus the rise at every point', () => {
    for (const point of SAMPLE_POINTS) {
      expect(eavePlaneHeightAt(body, levelPlane(DECK_RISE_MM), point)).toBe(
        PLATE_HEIGHT_MM + DECK_RISE_MM,
      )
    }
  })
})

describe('halfPlaneBelow for a level plane and a sloped plane', () => {
  const sloped = slopedPlane({ x: 0, y: 1 })
  const level = levelPlane(DECK_RISE_MM)

  it('holds the points past the line where the sloped plane reaches the level plane', () => {
    for (const x of [0, AWAY_MM, -AWAY_MM]) {
      expect(isBelow(level, sloped, { x, y: CREASE_DISTANCE_MM + 1 })).toBe(true)
      expect(isBelow(level, sloped, { x, y: CREASE_DISTANCE_MM - 1 })).toBe(false)
    }
  })

  it('holds the points short of that line when the sloped plane is asked first', () => {
    for (const x of [0, AWAY_MM, -AWAY_MM]) {
      expect(isBelow(sloped, level, { x, y: CREASE_DISTANCE_MM - 1 })).toBe(true)
      expect(isBelow(sloped, level, { x, y: CREASE_DISTANCE_MM + 1 })).toBe(false)
    }
  })

  it('gives finite numbers in both orders', () => {
    expect(numbersOf(level, sloped).filter((value) => !Number.isFinite(value))).toEqual([])
    expect(numbersOf(sloped, level).filter((value) => !Number.isFinite(value))).toEqual([])
  })
})

describe('halfPlaneBelow for a level plane and a sloped plane on a slanted edge', () => {
  // The sloped plane rises 2 per unit along (0.6, 0.8), so it meets the deck where
  // 0.6 x + 0.8 y = 1000.
  const inward = { x: 0.6, y: 0.8 }
  const alongEdge = { x: -0.8, y: 0.6 }
  const sloped = slopedPlane(inward)
  const level = levelPlane(DECK_RISE_MM)

  function pointAt(distanceInward: number, distanceAlong: number): Point {
    return {
      x: inward.x * distanceInward + alongEdge.x * distanceAlong,
      y: inward.y * distanceInward + alongEdge.y * distanceAlong,
    }
  }

  it('holds the points past the slanted crease for the level plane and the rest for the sloped', () => {
    for (const distanceAlong of [0, AWAY_MM, -AWAY_MM]) {
      const past = pointAt(CREASE_DISTANCE_MM + 1, distanceAlong)
      const short = pointAt(CREASE_DISTANCE_MM - 1, distanceAlong)

      expect(isBelow(level, sloped, past)).toBe(true)
      expect(isBelow(level, sloped, short)).toBe(false)
      expect(isBelow(sloped, level, past)).toBe(false)
      expect(isBelow(sloped, level, short)).toBe(true)
    }
  })

  it('gives finite numbers in both orders', () => {
    expect(numbersOf(level, sloped).filter((value) => !Number.isFinite(value))).toEqual([])
    expect(numbersOf(sloped, level).filter((value) => !Number.isFinite(value))).toEqual([])
  })
})

describe('halfPlaneBelow for two level planes', () => {
  it('holds every point in both directions when the rises are equal', () => {
    const first = levelPlane(DECK_RISE_MM)
    const second = { ...levelPlane(DECK_RISE_MM), origin: { x: 700, y: 900 } }

    for (const point of SAMPLE_POINTS) {
      expect(isBelow(first, second, point)).toBe(true)
      expect(isBelow(second, first, point)).toBe(true)
    }
  })

  it('holds every point for the lower plane against the higher one', () => {
    const lower = levelPlane(DECK_RISE_MM)
    const higher = levelPlane(HIGHER_DECK_RISE_MM)

    for (const point of SAMPLE_POINTS) {
      expect(isBelow(lower, higher, point)).toBe(true)
    }
  })

  it('holds no point for the higher plane against the lower one', () => {
    const lower = levelPlane(DECK_RISE_MM)
    const higher = levelPlane(HIGHER_DECK_RISE_MM)

    for (const point of SAMPLE_POINTS) {
      expect(isBelow(higher, lower, point)).toBe(false)
    }
  })

  it('gives finite numbers', () => {
    const first = levelPlane(DECK_RISE_MM)
    const second = levelPlane(HIGHER_DECK_RISE_MM)

    expect(numbersOf(first, second).filter((value) => !Number.isFinite(value))).toEqual([])
    expect(numbersOf(first, first).filter((value) => !Number.isFinite(value))).toEqual([])
  })
})
