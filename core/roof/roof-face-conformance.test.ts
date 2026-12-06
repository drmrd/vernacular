import { describe, expect, it } from 'vitest'
import type { Point } from '../model/types'
import type { KeyedCorner, Labels } from './keyed-region-clip'
import { conformedRegions } from './roof-face-conformance'

const FOOTPRINT_LINE_0: Labels = { footprintLines: [0], planes: [] }
const FOOTPRINT_LINE_2: Labels = { footprintLines: [2], planes: [] }
const CREASE_OF_PLANES_0_AND_1: Labels = { footprintLines: [], planes: [0, 1] }

function corner(point: Point, key: Labels, outgoing: Labels): KeyedCorner {
  return { point, ...key, outgoing }
}

/** Plane 0's triangle, whose edge from (0, 0) to (1, 1) lies on footprint line 0. */
function planeZeroTriangle(): KeyedCorner[] {
  return [
    corner({ x: 0, y: 0 }, { footprintLines: [0, 2], planes: [] }, FOOTPRINT_LINE_0),
    corner({ x: 1, y: 1 }, { footprintLines: [0], planes: [0, 1] }, CREASE_OF_PLANES_0_AND_1),
    corner({ x: 0, y: 1 }, { footprintLines: [2], planes: [0, 1] }, FOOTPRINT_LINE_2),
  ]
}

function cornerOnPlaneZeroEdge(planes: readonly number[]): KeyedCorner {
  return corner({ x: 0.5, y: 0.5 }, { footprintLines: [0], planes }, FOOTPRINT_LINE_0)
}

function pointsOf(region: readonly KeyedCorner[] | undefined): Point[] {
  return (region ?? []).map(({ point }) => point)
}

describe('conformedRegions', () => {
  it('leaves out a corner whose key does not name the plane, even where its footprint label matches the edge', () => {
    const [region] = conformedRegions([planeZeroTriangle(), [cornerOnPlaneZeroEdge([1, 2])]])

    expect(region).toHaveLength(3)
  })

  it('does not insert a corner of the region a second time', () => {
    const [region] = conformedRegions([planeZeroTriangle()])

    expect(pointsOf(region)).toEqual(pointsOf(planeZeroTriangle()))
  })

  it('inserts a corner whose key names the plane between the ends of the edge it lies on', () => {
    const [region] = conformedRegions([planeZeroTriangle(), [cornerOnPlaneZeroEdge([0, 2])]])

    expect(pointsOf(region)).toEqual([
      { x: 0, y: 0 },
      { x: 0.5, y: 0.5 },
      { x: 1, y: 1 },
      { x: 0, y: 1 },
    ])
  })
})
