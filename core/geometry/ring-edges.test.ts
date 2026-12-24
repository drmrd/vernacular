import { describe, expect, it } from 'vitest'

import type { Point } from '../model/types'
import { splitEdgesAlong, splitEdgesAlongRing, type PlanEdge } from './ring-edges'
import { LENGTH_TOLERANCE_MM } from './tolerance'

// A 4000 mm square without one quarter.
const L_RING: readonly Point[] = [
  { x: 0, y: 0 },
  { x: 4000, y: 0 },
  { x: 4000, y: 2000 },
  { x: 2000, y: 2000 },
  { x: 2000, y: 4000 },
  { x: 0, y: 4000 },
]
/** The same ring with a straight corner in the middle of its first side. */
const L_RING_WITH_A_STRAIGHT_CORNER: readonly Point[] = [
  ...L_RING.slice(0, 1),
  { x: 2000, y: 0 },
  ...L_RING.slice(1),
]
type Xy = readonly [number, number]

const A_FEW_MM = 3
const WITHIN_TOLERANCE_MM = LENGTH_TOLERANCE_MM / 2

function edge([fromX, fromY]: Xy, [toX, toY]: Xy): PlanEdge {
  return { from: { x: fromX, y: fromY }, to: { x: toX, y: toY } }
}

describe('splitEdgesAlongRing', () => {
  it('parts an edge that runs on past a corner of the ring, in the direction of the edge', () => {
    const parted = splitEdgesAlongRing([edge([5000, 0], [3000, 0])], L_RING)

    expect(parted).toEqual({
      along: [edge([4000, 0], [3000, 0])],
      apart: [edge([5000, 0], [4000, 0])],
    })
  })

  it('gives back whole an edge that is a side of the ring', () => {
    const side = edge([4000, 0], [4000, 2000])

    const parted = splitEdgesAlongRing([side], L_RING)

    expect(parted).toEqual({ along: [side], apart: [] })
  })

  it('splits an edge over two sides in line into two parts that both run along the ring', () => {
    const parted = splitEdgesAlongRing([edge([0, 0], [4000, 0])], L_RING_WITH_A_STRAIGHT_CORNER)

    expect(parted).toEqual({
      along: [edge([0, 0], [2000, 0]), edge([2000, 0], [4000, 0])],
      apart: [],
    })
  })

  it('keeps apart an edge a few millimeters inside a side, and along one within the tolerance', () => {
    const inside = edge([500, A_FEW_MM], [1500, A_FEW_MM])
    const onTheSide = edge([2500, WITHIN_TOLERANCE_MM], [3500, WITHIN_TOLERANCE_MM])

    const parted = splitEdgesAlongRing([inside, onTheSide], L_RING)

    expect(parted).toEqual({ along: [onTheSide], apart: [inside] })
  })

  it('does not split an edge at a ring corner within the tolerance of its end', () => {
    const overshooting = edge([1000, 0], [4000 + WITHIN_TOLERANCE_MM, 0])

    const parted = splitEdgesAlongRing([overshooting], L_RING)

    expect(parted).toEqual({ along: [overshooting], apart: [] })
  })

  it('splits an edge across a side at the crossing, with both parts apart from the ring', () => {
    const parted = splitEdgesAlongRing([edge([1000, -500], [1000, 500])], L_RING)

    expect(parted).toEqual({
      along: [],
      apart: [edge([1000, -500], [1000, 0]), edge([1000, 0], [1000, 500])],
    })
  })
})

describe('splitEdgesAlong', () => {
  it('cuts an edge at both ends of a stretch in its middle and parts the three pieces', () => {
    const stretch = edge([3000, 0], [1000, 0])

    const parted = splitEdgesAlong([edge([0, 0], [4000, 0])], [stretch])

    expect(parted).toEqual({
      along: [edge([1000, 0], [3000, 0])],
      apart: [edge([0, 0], [1000, 0]), edge([3000, 0], [4000, 0])],
    })
  })
})
