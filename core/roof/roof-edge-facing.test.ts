import { describe, expect, it } from 'vitest'
import type { Roof, RoofEdge } from '../model/roof'
import { roofEdgeFacing } from './roof-edge-facing'

const WIDTH_MM = 4000
const DEPTH_MM = 3000

function edge(id: string, x: number, y: number): RoofEdge {
  return { id, start: { x, y }, kind: 'eave' }
}

function roofOf(outline: RoofEdge[]): Roof {
  return { id: 'roof-1', outline, pitch: 0.5, overhang: 300, rakeOverhang: 150 }
}

/** Counterclockwise from the plan's lower left: bottom, right, top, left. */
const rectangle = roofOf([
  edge('bottom', 0, 0),
  edge('right', WIDTH_MM, 0),
  edge('top', WIDTH_MM, DEPTH_MM),
  edge('left', 0, DEPTH_MM),
])

describe('roofEdgeFacing', () => {
  it('names the compass side each edge of a rectangle faces when north is plan-up', () => {
    expect(roofEdgeFacing(rectangle, 'top')).toBe('north')
    expect(roofEdgeFacing(rectangle, 'right')).toBe('east')
    expect(roofEdgeFacing(rectangle, 'bottom')).toBe('south')
    expect(roofEdgeFacing(rectangle, 'left')).toBe('west')
  })

  it('turns the compass sides with the north bearing', () => {
    expect(roofEdgeFacing(rectangle, 'left', Math.PI / 2)).toBe('north')
    expect(roofEdgeFacing(rectangle, 'top', Math.PI / 2)).toBe('east')
  })

  it('turns the compass sides for a north bearing more than a full turn clockwise', () => {
    const bearing = (-5 * Math.PI) / 2

    expect(roofEdgeFacing(rectangle, 'right', bearing)).toBe('north')
    expect(roofEdgeFacing(rectangle, 'left', bearing)).toBe('south')
    expect(roofEdgeFacing(rectangle, 'top', bearing)).toBe('west')
  })

  it('turns the compass sides for a north bearing past a full turn counterclockwise', () => {
    const bearing = 2 * Math.PI + Math.PI / 2

    expect(roofEdgeFacing(rectangle, 'left', bearing)).toBe('north')
    expect(roofEdgeFacing(rectangle, 'top', bearing)).toBe('east')
  })

  it('names a diagonal point for an edge that faces between two sides', () => {
    const triangle = roofOf([
      edge('bottom', 0, 0),
      edge('slanted', WIDTH_MM, 0),
      edge('left', 0, WIDTH_MM),
    ])

    expect(roofEdgeFacing(triangle, 'slanted')).toBe('northeast')
  })

  it('names the same compass side for an edge whether the outline winds counterclockwise or clockwise', () => {
    const clockwiseRectangle = roofOf([
      edge('bottom', WIDTH_MM, 0),
      edge('left', 0, 0),
      edge('top', 0, DEPTH_MM),
      edge('right', WIDTH_MM, DEPTH_MM),
    ])

    for (const id of ['top', 'right', 'bottom', 'left']) {
      expect(roofEdgeFacing(clockwiseRectangle, id)).toBe(roofEdgeFacing(rectangle, id))
    }
  })

  it('gives no side for an edge id the roof does not have', () => {
    expect(roofEdgeFacing(rectangle, 'missing')).toBeUndefined()
  })
})
