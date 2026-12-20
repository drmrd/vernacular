import { describe, expect, it } from 'vitest'
import { JOIN_DISTANCE_MM } from '../geometry/tolerance'
import type { Point } from '../model/types'
import { porchPlacement } from './porch-placement'
import {
  attachedCount,
  expectOutlineCorners,
  FLOOR_ID,
  placed,
  projectWith,
} from './porch-placement-across-a-corner-test-support'

function corners(...pairs: [number, number][]): Point[] {
  return pairs.map(([x, y]) => ({ x, y }))
}

/** The house is the box from (0, 0) to (10000, 6000); a rectangle on its south face reaching `into` mm in. */
function southRectangle(into: number): Point[] {
  return corners([1000, -2000], [9000, -2000], [9000, into], [1000, into])
}

/** The L around the south-west corner of the house, its inside corner `into` mm inside the house. */
function wrapAround(into: number): Point[] {
  return corners(
    [-2000, -2000],
    [10000, -2000],
    [10000, into],
    [into, into],
    [into, 4000],
    [-2000, 4000],
  )
}

describe('porchPlacement of a porch that grazes the house', () => {
  it.each([0.5, JOIN_DISTANCE_MM])(
    'keeps the drawn corners of a rectangle that overlaps the south face by %s mm',
    (into) => {
      const porch = placed(porchPlacement(projectWith({}), FLOOR_ID, southRectangle(into)))

      expectOutlineCorners(porch, southRectangle(into))
      expect(attachedCount(porch)).toBe(1)
    },
  )

  it.each([0.5, JOIN_DISTANCE_MM])(
    'keeps the drawn corners of an L whose inside corner is %s mm inside the house',
    (into) => {
      const porch = placed(porchPlacement(projectWith({}), FLOOR_ID, wrapAround(into)))

      expectOutlineCorners(porch, wrapAround(into))
    },
  )
})
