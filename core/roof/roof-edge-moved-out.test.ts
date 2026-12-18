import { describe, expect, it } from 'vitest'
import type { Point } from '../model/types'
import type { Roof } from '../model/roof'
import { createRoof } from './create-roof'
import { roofWithEdgeMovedOut } from './roof-edge-moved-out'

const PITCH = 0.25
const OVERHANG_MM = 300
const PLATE_MM = 2700
const SLOT_DEPTH_MM = 1500

function porchRoofOf(corners: [Point, Point, Point, Point]): Roof {
  const ids = ['south', 'east', 'north', 'west']
  const kinds = ['eave', 'eave', 'abutting', 'eave'] as const
  return createRoof({
    id: 'porch',
    edges: corners.map((start, index) => ({ id: ids[index]!, start, kind: kinds[index]! })),
    pitch: PITCH,
    overhang: OVERHANG_MM,
    rakeOverhang: OVERHANG_MM,
    plateHeight: PLATE_MM,
  })
}

const rectangle = porchRoofOf([
  { x: 2000, y: -2000 },
  { x: 8000, y: -2000 },
  { x: 8000, y: 0 },
  { x: 2000, y: 0 },
])
const widening = porchRoofOf([
  { x: 3000, y: -1500 },
  { x: 7000, y: -1500 },
  { x: 8000, y: 0 },
  { x: 2000, y: 0 },
])
const narrowing = porchRoofOf([
  { x: 2000, y: -2000 },
  { x: 8000, y: -2000 },
  { x: 7000, y: 0 },
  { x: 3000, y: 0 },
])

function startsOf(roof: Roof | undefined): Point[] | undefined {
  return roof?.outline.map((edge) => edge.start)
}

describe('roofWithEdgeMovedOut', () => {
  it('moves the north edge of a rectangle out and carries its two corners with it', () => {
    const moved = roofWithEdgeMovedOut(rectangle, 'north', SLOT_DEPTH_MM)

    expect(startsOf(moved)).toEqual([
      { x: 2000, y: -2000 },
      { x: 8000, y: -2000 },
      { x: 8000, y: 1500 },
      { x: 2000, y: 1500 },
    ])
    expect(moved).toEqual({
      ...rectangle,
      outline: [
        { ...rectangle.outline[0]!, start: { x: 2000, y: -2000 } },
        { ...rectangle.outline[1]!, start: { x: 8000, y: -2000 } },
        { ...rectangle.outline[2]!, start: { x: 8000, y: 1500 } },
        { ...rectangle.outline[3]!, start: { x: 2000, y: 1500 } },
      ],
    })
  })

  it('moves the west edge, the last one, out and carries the first outline corner with it', () => {
    const moved = roofWithEdgeMovedOut(rectangle, 'west', 1000)

    expect(startsOf(moved)).toEqual([
      { x: 1000, y: -2000 },
      { x: 8000, y: -2000 },
      { x: 8000, y: 0 },
      { x: 1000, y: 0 },
    ])
  })

  it('gives nothing for an edge id the roof does not have', () => {
    expect(roofWithEdgeMovedOut(rectangle, 'missing', 1000)).toBeUndefined()
  })

  it('follows the slanted sides of a trapezoid that widens toward the edge', () => {
    const moved = roofWithEdgeMovedOut(widening, 'north', SLOT_DEPTH_MM)

    expect(startsOf(moved)).toEqual([
      { x: 3000, y: -1500 },
      { x: 7000, y: -1500 },
      { x: 9000, y: 1500 },
      { x: 1000, y: 1500 },
    ])
  })

  it('follows the slanted sides of a trapezoid that narrows toward the edge', () => {
    const moved = roofWithEdgeMovedOut(narrowing, 'north', 1000)

    expect(startsOf(moved)).toEqual([
      { x: 2000, y: -2000 },
      { x: 8000, y: -2000 },
      { x: 6500, y: 1000 },
      { x: 3500, y: 1000 },
    ])
  })

  it('gives nothing when the edge would pass the point where its neighbors meet', () => {
    expect(roofWithEdgeMovedOut(narrowing, 'north', 5000)).toBeUndefined()
  })

  it('gives an equal roof for a distance of 0', () => {
    expect(roofWithEdgeMovedOut(rectangle, 'north', 0)).toEqual(rectangle)
  })
})
