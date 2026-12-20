import { describe, expect, it } from 'vitest'
import type { Roof, RoofEdge } from '../model/roof'
import { samplePorch } from '../porch/porch-samples-test-support'
import { roofEdgeFacing } from '../roof/roof-edge-facing'
import { outlineCornerFacing, outlineEdgeFacing, type FacingEdge } from './outline-edge-facing'

const WIDTH_MM = 4000
const DEPTH_MM = 3000
const QUARTER_TURN = Math.PI / 2

function edge(id: string, x: number, y: number): FacingEdge {
  return { id, start: { x, y } }
}

/** Counterclockwise from the plan's lower left: bottom, right, top, left. */
const rectangle: FacingEdge[] = [
  edge('bottom', 0, 0),
  edge('right', WIDTH_MM, 0),
  edge('top', WIDTH_MM, DEPTH_MM),
  edge('left', 0, DEPTH_MM),
]

describe('outlineEdgeFacing', () => {
  it('names the side each edge of a rectangle faces when north is plan-up', () => {
    expect(outlineEdgeFacing(rectangle, 'top')).toBe('north')
    expect(outlineEdgeFacing(rectangle, 'right')).toBe('east')
    expect(outlineEdgeFacing(rectangle, 'bottom')).toBe('south')
    expect(outlineEdgeFacing(rectangle, 'left')).toBe('west')
  })

  it('turns the sides with the north bearing', () => {
    expect(outlineEdgeFacing(rectangle, 'left', QUARTER_TURN)).toBe('north')
    expect(outlineEdgeFacing(rectangle, 'top', QUARTER_TURN)).toBe('east')
  })

  it('names the same side whichever way the outline winds', () => {
    const clockwise: FacingEdge[] = [
      edge('bottom', WIDTH_MM, 0),
      edge('left', 0, 0),
      edge('top', 0, DEPTH_MM),
      edge('right', WIDTH_MM, DEPTH_MM),
    ]

    for (const id of ['top', 'right', 'bottom', 'left']) {
      expect(outlineEdgeFacing(clockwise, id)).toBe(outlineEdgeFacing(rectangle, id))
    }
  })

  it('treats a zero-area outline as counterclockwise', () => {
    const outAndBack: FacingEdge[] = [edge('out', 0, 0), edge('back', WIDTH_MM, 0)]

    expect(outlineEdgeFacing(outAndBack, 'out')).toBe('south')
    expect(outlineEdgeFacing(outAndBack, 'back')).toBe('north')
  })

  it('gives no side for an edge id the outline does not have', () => {
    expect(outlineEdgeFacing(rectangle, 'missing')).toBeUndefined()
  })

  it('names the sides of the sample porch south, east, north, and west', () => {
    const { outline } = samplePorch()

    expect(outline.map((porchEdge) => outlineEdgeFacing(outline, porchEdge.id))).toEqual([
      'south',
      'east',
      'north',
      'west',
    ])
  })

  it('gives what roofEdgeFacing gives for every edge of a roof outline', () => {
    const roofOutline: RoofEdge[] = [
      { id: 'a', start: { x: 0, y: 0 }, kind: 'eave' },
      { id: 'b', start: { x: WIDTH_MM, y: 0 }, kind: 'eave' },
      { id: 'c', start: { x: WIDTH_MM, y: DEPTH_MM }, kind: 'eave' },
      { id: 'd', start: { x: 0, y: WIDTH_MM }, kind: 'eave' },
    ]
    const roof: Roof = {
      id: 'roof-1',
      outline: roofOutline,
      pitch: 0.5,
      overhang: 300,
      rakeOverhang: 150,
    }

    for (const bearing of [0, QUARTER_TURN]) {
      for (const { id } of roofOutline) {
        expect(outlineEdgeFacing(roof.outline, id, bearing)).toBe(roofEdgeFacing(roof, id, bearing))
      }
    }
  })
})

describe('outlineCornerFacing', () => {
  it('names the corner at the start of each edge of a rectangle when north is plan-up', () => {
    expect(outlineCornerFacing(rectangle, 'bottom')).toBe('southwest')
    expect(outlineCornerFacing(rectangle, 'right')).toBe('southeast')
    expect(outlineCornerFacing(rectangle, 'top')).toBe('northeast')
    expect(outlineCornerFacing(rectangle, 'left')).toBe('northwest')
  })

  it('turns the corners with the north bearing', () => {
    expect(outlineCornerFacing(rectangle, 'bottom', QUARTER_TURN)).toBe('northwest')
    expect(outlineCornerFacing(rectangle, 'right', QUARTER_TURN)).toBe('southwest')
    expect(outlineCornerFacing(rectangle, 'top', QUARTER_TURN)).toBe('southeast')
    expect(outlineCornerFacing(rectangle, 'left', QUARTER_TURN)).toBe('northeast')
  })

  it('names the same corner whichever way the outline winds', () => {
    const clockwise: FacingEdge[] = [
      edge('bottom', WIDTH_MM, 0),
      edge('left', 0, 0),
      edge('top', 0, DEPTH_MM),
      edge('right', WIDTH_MM, DEPTH_MM),
    ]

    expect(outlineCornerFacing(clockwise, 'bottom')).toBe('southeast')
    expect(outlineCornerFacing(clockwise, 'left')).toBe('southwest')
    expect(outlineCornerFacing(clockwise, 'top')).toBe('northwest')
    expect(outlineCornerFacing(clockwise, 'right')).toBe('northeast')
  })

  it('gives no corner for an edge id the outline does not have', () => {
    expect(outlineCornerFacing(rectangle, 'missing')).toBeUndefined()
  })
})
