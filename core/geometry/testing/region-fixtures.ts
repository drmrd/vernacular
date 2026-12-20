import { expect } from 'vitest'
import type { Point } from '../../model/types'
import type { PlanRegion } from '../region-difference'
import { LENGTH_TOLERANCE_MM } from '../tolerance'

export interface Box {
  readonly minX: number
  readonly minY: number
  readonly maxX: number
  readonly maxY: number
}

/** The four corners of the axis-aligned box, counterclockwise from its minimum corner. */
export function box({ minX, minY, maxX, maxY }: Box): Point[] {
  return [
    { x: minX, y: minY },
    { x: maxX, y: minY },
    { x: maxX, y: maxY },
    { x: minX, y: maxY },
  ]
}

/** The axis-aligned rectangle with its minimum corner at `min`. */
export function rectangle(min: Point, width: number, height: number): Point[] {
  return box({ minX: min.x, minY: min.y, maxX: min.x + width, maxY: min.y + height })
}

/** The axis-aligned square of side `size` centered on `center`. */
export function squareAround(center: Point, size: number): Point[] {
  const half = size / 2
  return box({
    minX: center.x - half,
    minY: center.y - half,
    maxX: center.x + half,
    maxY: center.y + half,
  })
}

/** Turns the points about the origin by `radians`, then moves them by `offset`. */
export function turned(
  points: readonly Point[],
  radians: number,
  offset: Point = { x: 0, y: 0 },
): Point[] {
  const cos = Math.cos(radians)
  const sin = Math.sin(radians)
  return points.map(({ x, y }) => ({
    x: x * cos - y * sin + offset.x,
    y: x * sin + y * cos + offset.y,
  }))
}

/** The corners in order of x, then y, so that rings can be compared whatever corner they start at. */
export function sortedCorners(ring: readonly Point[]): Point[] {
  return [...ring].sort((a, b) => a.x - b.x || a.y - b.y)
}

export function onlyRegion(regions: readonly PlanRegion[]): PlanRegion {
  const [region] = regions
  if (regions.length !== 1 || region === undefined) {
    throw new Error(`expected exactly one region, got ${regions.length}`)
  }
  return region
}

/** Expects no two corners of the ring to lie within the length tolerance of each other. */
export function expectDistinctCorners(ring: readonly Point[]): void {
  ring.forEach((corner, index) => {
    ring.slice(index + 1).forEach((other) => {
      expect(Math.hypot(corner.x - other.x, corner.y - other.y)).toBeGreaterThan(
        LENGTH_TOLERANCE_MM,
      )
    })
  })
}

/** Four rectangles that close a ring of the given thickness around `outer`, overlapping at the corners. */
export function frameFootprints(outer: Box, thickness: number): Point[][] {
  const { minX, minY, maxX, maxY } = outer
  return [
    box({ minX, minY, maxX, maxY: minY + thickness }),
    box({ minX, minY: maxY - thickness, maxX, maxY }),
    box({ minX, minY, maxX: minX + thickness, maxY }),
    box({ minX: maxX - thickness, minY, maxX, maxY }),
  ]
}
