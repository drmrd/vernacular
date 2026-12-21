import { describe, expect, it } from 'vitest'
import { distance } from '../geometry/point'
import type { Porch } from '../model/porch'
import type { Point } from '../model/types'
import { porchAprons, porchArea } from './porch-deck'
import { porchBeams } from './porch-beam-ceiling'
import {
  insideCornerPorch,
  SAMPLE_SUPPORTS,
  wrapAroundPorch,
} from './porch-inside-corner-samples-test-support'
import { porchLevels } from './porch-levels'
import { porchRailing } from './porch-railing'
import { SAMPLE_PORCH_CONTEXT } from './porch-samples-test-support'
import { porchColumnPositions, porchEdgeStations } from './porch-stations'

const SUPPORTS = { ...SAMPLE_SUPPORTS, pierWidth: 400 }
const RAILING_HEIGHT_MM = 900
const NEAR_MM = 1
const KEEP_OUT_MM = 500
const WRAP_AROUND_AREA_MM2 = 36_000_000
const INSIDE_CORNER_AREA_MM2 = 14_000_000
const SOUTH_SEAM = [
  { x: -2000, y: 0 },
  { x: 0, y: 0 },
] as const
const WEST_SEAM = [
  { x: 0, y: -2000 },
  { x: 0, y: 0 },
] as const

function supported(porch: Porch): Porch {
  return { ...porch, supports: SUPPORTS, railing: { height: RAILING_HEIGHT_MM } }
}

function onSegment(point: Point, [from, to]: readonly [Point, Point]): boolean {
  return distance(from, point) + distance(point, to) - distance(from, to) < NEAR_MM
}

describe('the area of a porch with inside corners', () => {
  it('is the area of the L that the wrap-around porch covers', () => {
    expect(porchArea(wrapAroundPorch())).toBe(WRAP_AROUND_AREA_MM2)
  })

  it('is the area of the L that the porch in the angle of a house covers', () => {
    expect(porchArea(insideCornerPorch())).toBe(INSIDE_CORNER_AREA_MM2)
  })
})

describe('the columns of a porch with an inside corner', () => {
  it('puts one column on the inside corner of a porch in the angle of a house', () => {
    const columns = porchColumnPositions(supported(insideCornerPorch()))

    const atCorner = columns.filter((column) => distance(column, { x: 3200, y: -1800 }) < NEAR_MM)
    expect(atCorner).toHaveLength(1)
  })

  it('keeps every column off the corner and the seams of the wrap-around porch', () => {
    const columns = porchColumnPositions(supported(wrapAroundPorch()))

    expect(columns.length).toBeGreaterThan(0)
    for (const column of columns) {
      expect(distance(column, { x: 0, y: 0 })).toBeGreaterThan(KEEP_OUT_MM)
      expect(onSegment(column, SOUTH_SEAM)).toBe(false)
      expect(onSegment(column, WEST_SEAM)).toBe(false)
    }
  })

  it('lists each station of the open edges once and none for the attached edges', () => {
    const porch = supported(wrapAroundPorch())
    const stations = porchEdgeStations(porch)
    const listed = stations.flatMap((edge) => edge.stations.filter((_, i) => !edge.atWall[i]))

    expect(stations.map((edge) => edge.edgeId)).toStrictEqual([
      'south',
      'east-end',
      'north-end',
      'west',
    ])
    for (const column of porchColumnPositions(porch)) {
      expect(listed.some((station) => distance(station, column) < NEAR_MM)).toBe(true)
    }
  })
})

describe('the beams, railings, and aprons of the wrap-around porch', () => {
  const porch = supported(wrapAroundPorch())
  const levels = porchLevels(porch, SAMPLE_PORCH_CONTEXT)
  const open = ['south', 'east-end', 'north-end', 'west']

  it('has a beam on each open edge and on none of the attached edges', () => {
    expect(new Set(porchBeams(porch, levels).map((beam) => beam.edgeId))).toStrictEqual(
      new Set(open),
    )
  })

  it('has a railing run on each open edge and on none of the attached edges', () => {
    expect(new Set(porchRailing(porch, levels).map((run) => run.edgeId))).toStrictEqual(
      new Set(open),
    )
  })

  it('has an apron on each open edge and on none of the attached edges', () => {
    expect(porchAprons(porch, levels).map((apron) => apron.edgeId)).toStrictEqual(open)
  })

  it('has no beam or railing run along a seam', () => {
    const runs = [...porchBeams(porch, levels), ...porchRailing(porch, levels)]
    for (const run of runs) {
      expect(onSegment(run.from, SOUTH_SEAM) && onSegment(run.to, SOUTH_SEAM)).toBe(false)
      expect(onSegment(run.from, WEST_SEAM) && onSegment(run.to, WEST_SEAM)).toBe(false)
    }
  })
})
