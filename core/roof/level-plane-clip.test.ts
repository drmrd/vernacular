import { describe, expect, it } from 'vitest'
import { halfPlaneLeftOf } from '../geometry/convex-clip'
import type { Point } from '../model/types'
import {
  clipKeyed,
  halfPlaneBelow,
  type KeyedCorner,
  type Labels,
  type RegionLines,
} from './keyed-region-clip'
import type { RoofBodyPlane } from './roof-body'

const SIDE_MM = 4000
const LOWER_RISE_MM = 2000
const HIGHER_RISE_MM = 3000

const SQUARE: readonly Point[] = [
  { x: 0, y: 0 },
  { x: SIDE_MM, y: 0 },
  { x: SIDE_MM, y: SIDE_MM },
  { x: 0, y: SIDE_MM },
]

function levelPlane(rise: number, origin: Point): RoofBodyPlane {
  return { edgeId: 'south', origin, inward: { x: 0, y: 1 }, pitch: 0, rise, tier: 1 }
}

function footprintLine(index: number): Labels {
  return { footprintLines: [index], planes: [] }
}

/** The square as a region whose corner `index` sits between footprint lines `index - 1` and `index`. */
function squareRegion(): KeyedCorner[] {
  return SQUARE.map((point, index) => {
    const previous = (index + SQUARE.length - 1) % SQUARE.length
    return {
      point,
      footprintLines: [previous, index].sort((first, second) => first - second),
      planes: [],
      outgoing: footprintLine(index),
    }
  })
}

function linesAmong(planes: readonly RoofBodyPlane[]): RegionLines {
  return {
    footprintLines: SQUARE.map((corner, index) =>
      halfPlaneLeftOf(corner, SQUARE[(index + 1) % SQUARE.length] ?? corner),
    ),
    planes,
    pointByKey: new Map(),
  }
}

const CREASE: Labels = { footprintLines: [], planes: [0, 1] }

/** The square clipped to the side of the crease where `planes[0]` is at most as high as `planes[1]`. */
function clippedBelow(planes: readonly [RoofBodyPlane, RoofBodyPlane]): KeyedCorner[] {
  const [plane, other] = planes
  return clipKeyed(
    squareRegion(),
    { line: CREASE, halfPlane: halfPlaneBelow(plane, other) },
    linesAmong(planes),
  )
}

const lower = levelPlane(LOWER_RISE_MM, { x: 0, y: 0 })
const higher = levelPlane(HIGHER_RISE_MM, { x: 0, y: 0 })
const sameHeightElsewhere = levelPlane(LOWER_RISE_MM, { x: 700, y: 900 })

describe('a region clipped by the crease of two level planes', () => {
  it('stays whole, corner for corner, on the side where the lower plane is the lower', () => {
    expect(clippedBelow([lower, higher])).toStrictEqual(squareRegion())
  })

  it('is empty on the side where the higher plane is the lower', () => {
    expect(clippedBelow([higher, lower])).toStrictEqual([])
  })

  it('stays whole for either of two level planes at the same height', () => {
    expect(clippedBelow([lower, sameHeightElsewhere])).toStrictEqual(squareRegion())
    expect(clippedBelow([sameHeightElsewhere, lower])).toStrictEqual(squareRegion())
  })
})
