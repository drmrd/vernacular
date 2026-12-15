import { describe, expect, it } from 'vitest'
import type { Point } from '../model/types'
import { spanInside } from './segment-convex-span'
import { LENGTH_TOLERANCE_MM } from './tolerance'

const SIDE_MM = 1000
const SQUARE: Point[] = [
  { x: 0, y: 0 },
  { x: SIDE_MM, y: 0 },
  { x: SIDE_MM, y: SIDE_MM },
  { x: 0, y: SIDE_MM },
]
const BEYOND_TOLERANCE_MM = 0.0011
const MIDDLE_MM = 500

function at(x: number, y: number): Point {
  return { x, y }
}

describe('spanInside of a segment against a convex region', () => {
  it('spans the whole segment, off every side, when the segment lies inside the region', () => {
    expect(spanInside(at(200, 300), at(800, 700), SQUARE)).toEqual({
      from: 0,
      to: 1,
      onSide: false,
    })
  })

  it('finds no span for a segment wholly outside one side of the region', () => {
    expect(spanInside(at(-500, 200), at(-100, 800), SQUARE)).toBeUndefined()
    expect(spanInside(at(200, 1100), at(800, 1500), SQUARE)).toBeUndefined()
  })

  it('finds no span for a segment whose line passes through the region but whose ends stop short', () => {
    expect(spanInside(at(1500, 600), at(600, 1500), SQUARE)).toBeUndefined()
  })

  it('ends the span at the side the segment leaves through', () => {
    expect(spanInside(at(MIDDLE_MM, MIDDLE_MM), at(1500, MIDDLE_MM), SQUARE)).toEqual({
      from: 0,
      to: 0.5,
      onSide: false,
    })
    expect(spanInside(at(1500, MIDDLE_MM), at(MIDDLE_MM, MIDDLE_MM), SQUARE)).toEqual({
      from: 0.5,
      to: 1,
      onSide: false,
    })
  })

  it('spans only the part between the two sides a segment crosses', () => {
    expect(spanInside(at(-500, MIDDLE_MM), at(1500, MIDDLE_MM), SQUARE)).toEqual({
      from: 0.25,
      to: 0.75,
      onSide: false,
    })
  })

  it('does not depend on the winding of the region or on corners inside its hull', () => {
    const clockwiseWithInnerCorner = [...SQUARE].reverse().concat(at(MIDDLE_MM, MIDDLE_MM))
    expect(spanInside(at(-500, MIDDLE_MM), at(1500, MIDDLE_MM), clockwiseWithInnerCorner)).toEqual({
      from: 0.25,
      to: 0.75,
      onSide: false,
    })
  })

  it('reports a segment lying on a side as on the side and spanning all of it', () => {
    expect(spanInside(at(200, 0), at(800, 0), SQUARE)).toEqual({ from: 0, to: 1, onSide: true })
    expect(spanInside(at(250, 250), at(750, 750), diamond())).toEqual({
      from: 0,
      to: 1,
      onSide: true,
    })
  })

  it('spans only the part of a segment on a side that lies between the neighboring sides', () => {
    expect(spanInside(at(-1000, 0), at(3000, 0), SQUARE)).toEqual({
      from: 0.25,
      to: 0.5,
      onSide: true,
    })
  })

  it('finds no span for a segment that only touches the region at a corner', () => {
    expect(spanInside(at(500, 1500), at(1500, 500), SQUARE)).toBeUndefined()
  })
})

describe('spanInside of a segment with an end on the boundary of the region', () => {
  it('includes a segment that starts on a side and runs into the region', () => {
    expect(spanInside(at(MIDDLE_MM, 0), at(MIDDLE_MM, MIDDLE_MM), SQUARE)).toEqual({
      from: 0,
      to: 1,
      onSide: false,
    })
  })

  it('includes a segment that runs into the region and ends on a side', () => {
    expect(spanInside(at(MIDDLE_MM, MIDDLE_MM), at(MIDDLE_MM, SIDE_MM), SQUARE)).toEqual({
      from: 0,
      to: 1,
      onSide: false,
    })
  })

  it('excludes a segment that starts on a side and runs away from the region', () => {
    expect(spanInside(at(MIDDLE_MM, 0), at(MIDDLE_MM, -MIDDLE_MM), SQUARE)).toBeUndefined()
  })

  it('excludes a segment whose only part inside is within the tolerance of its start', () => {
    const insideByTolerance = at(MIDDLE_MM, LENGTH_TOLERANCE_MM)
    expect(spanInside(insideByTolerance, at(MIDDLE_MM, -MIDDLE_MM), SQUARE)).toBeUndefined()
  })
})

describe('spanInside of a segment parallel to a side of the region, near it', () => {
  function along(y: number) {
    return spanInside(at(200, y), at(800, y), SQUARE)
  }

  it('counts a segment inside the side by exactly the tolerance as on the side', () => {
    expect(along(LENGTH_TOLERANCE_MM)).toEqual({ from: 0, to: 1, onSide: true })
  })

  it('counts a segment outside the side by exactly the tolerance as on the side', () => {
    expect(along(-LENGTH_TOLERANCE_MM)).toEqual({ from: 0, to: 1, onSide: true })
  })

  it('counts a segment inside the side by more than the tolerance as inside, off the side', () => {
    expect(along(BEYOND_TOLERANCE_MM)).toEqual({ from: 0, to: 1, onSide: false })
  })

  it('finds no span for a segment outside the side by more than the tolerance', () => {
    expect(along(-BEYOND_TOLERANCE_MM)).toBeUndefined()
  })
})

function diamond(): Point[] {
  return [at(0, 0), at(SIDE_MM, SIDE_MM), at(0, 2 * SIDE_MM), at(-SIDE_MM, SIDE_MM)]
}
