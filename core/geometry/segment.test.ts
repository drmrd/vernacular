import { describe, expect, it } from 'vitest'
import { distanceToSegment, lineIntersection, pointOnSegment, segmentIntersection } from './segment'
import { ANGLE_TOLERANCE_RAD } from './tolerance'

describe('segmentIntersection', () => {
  it('returns the crossing point of two segments that intersect', () => {
    expect(
      segmentIntersection({ x: 0, y: 0 }, { x: 100, y: 100 }, { x: 0, y: 100 }, { x: 100, y: 0 }),
    ).toEqual({ x: 50, y: 50 })
  })

  it('returns null for parallel segments that never meet', () => {
    expect(
      segmentIntersection({ x: 0, y: 0 }, { x: 100, y: 0 }, { x: 0, y: 10 }, { x: 100, y: 10 }),
    ).toBeNull()
  })

  it('returns null for disjoint segments whose extents do not touch', () => {
    expect(
      segmentIntersection({ x: 0, y: 0 }, { x: 10, y: 0 }, { x: 20, y: 0 }, { x: 20, y: 10 }),
    ).toBeNull()
  })
})

describe('lineIntersection', () => {
  it('returns the crossing of two infinite lines that meet beyond their anchor points', () => {
    expect(
      lineIntersection({ x: 0, y: 0 }, { x: 1, y: 0 }, { x: 5, y: -3 }, { x: 0, y: 1 }),
    ).toEqual({ x: 5, y: 0 })
  })

  it('returns null for parallel lines that never meet', () => {
    expect(
      lineIntersection({ x: 0, y: 0 }, { x: 1, y: 0 }, { x: 0, y: 2 }, { x: 1, y: 0 }),
    ).toBeNull()
  })

  it('returns null for collinear lines', () => {
    expect(
      lineIntersection({ x: 0, y: 0 }, { x: 1, y: 0 }, { x: 9, y: 0 }, { x: 2, y: 0 }),
    ).toBeNull()
  })

  it('finds the crossing of perpendicular lines however short their direction vectors are', () => {
    const crossing = lineIntersection(
      { x: 0, y: 0 },
      { x: 1e-6, y: 0 },
      { x: 5, y: -3 },
      { x: 0, y: 1e-6 },
    )

    expect(crossing?.x).toBeCloseTo(5, 9)
    expect(crossing?.y).toBeCloseTo(0, 9)
  })

  it('treats lines within the angle tolerance as parallel however long their directions are', () => {
    const angle = ANGLE_TOLERANCE_RAD / 2

    expect(
      lineIntersection(
        { x: 0, y: 0 },
        { x: 1000, y: 0 },
        { x: 0, y: 2 },
        { x: 1000 * Math.cos(angle), y: 1000 * Math.sin(angle) },
      ),
    ).toBeNull()
  })
})

describe('pointOnSegment', () => {
  it('reports a point in the segment interior as on the segment', () => {
    expect(pointOnSegment({ x: 2000, y: 0 }, { x: 0, y: 0 }, { x: 4000, y: 0 }, 1)).toBe(true)
  })

  it('reports a point within tolerance of the segment as on the segment', () => {
    expect(pointOnSegment({ x: 2000, y: 0.5 }, { x: 0, y: 0 }, { x: 4000, y: 0 }, 1)).toBe(true)
  })

  it('reports a point off the segment as not on the segment', () => {
    expect(pointOnSegment({ x: 2000, y: 50 }, { x: 0, y: 0 }, { x: 4000, y: 0 }, 1)).toBe(false)
  })

  it('reports a point beyond the segment end as not on the segment', () => {
    expect(pointOnSegment({ x: 5000, y: 0 }, { x: 0, y: 0 }, { x: 4000, y: 0 }, 1)).toBe(false)
  })
})

describe('distanceToSegment', () => {
  it('measures perpendicular to the segment for a point beside its middle', () => {
    expect(distanceToSegment({ x: 2000, y: 300 }, { x: 0, y: 0 }, { x: 4000, y: 0 })).toBe(300)
  })

  it('measures to the nearest end for a point past an end', () => {
    expect(distanceToSegment({ x: 4300, y: 400 }, { x: 0, y: 0 }, { x: 4000, y: 0 })).toBe(500)
  })

  it('measures to the point itself for a segment of no length', () => {
    expect(distanceToSegment({ x: 300, y: 400 }, { x: 0, y: 0 }, { x: 0, y: 0 })).toBe(500)
  })
})
