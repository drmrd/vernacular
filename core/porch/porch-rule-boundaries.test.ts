import { describe, expect, it } from 'vitest'
import { SUPPORTED_EXTENT_MM } from '../geometry/tolerance'
import type { Porch, PorchEdge } from '../model/porch'
import type { Point } from '../model/types'
import { checkedPorch } from './porch-rules'
import { samplePorch } from './porch-samples-test-support'

const PIER_WIDTH_MM = 300
const PORCH_LENGTH_MM = 6000
const PORCH_DEPTH_MM = 2400
const SHALLOWEST_DEPTH_MM = 2 * PIER_WIDTH_MM
const ONE_MM = 1
const COLUMN_LINE_RULE = /column line must keep every porch edge at least one pier width long/
const EXTENT_RULE = 'Porch porch-sample leaves the supported extent of 1000000 mm'
const NEAR_STRAIGHT_DEPTH_MM = 0.0025
const SLIVER_HEIGHT_MM = 1000

/** The sample porch with open edges through these corners, no steps, and no roof. */
function bareThrough(corners: readonly Point[]): Porch {
  const outline: PorchEdge[] = corners.map((start, index) => ({
    id: `edge-${index}`,
    start,
    kind: 'open',
  }))
  const porch = samplePorch({ outline, steps: [] })
  delete porch.roof
  return porch
}

function rectangleOfDepth(depth: number): Point[] {
  return [
    { x: 0, y: 0 },
    { x: PORCH_LENGTH_MM, y: 0 },
    { x: PORCH_LENGTH_MM, y: depth },
    { x: 0, y: depth },
  ]
}

function box(low: Point, high: Point): Point[] {
  return [
    { x: low.x, y: low.y },
    { x: high.x, y: low.y },
    { x: high.x, y: high.y },
    { x: low.x, y: high.y },
  ]
}

describe('checkedPorch column line boundary', () => {
  it('accepts a porch whose column line edge is exactly one pier width long', () => {
    const porch = bareThrough(rectangleOfDepth(SHALLOWEST_DEPTH_MM))

    expect(checkedPorch(porch)).toEqual(porch)
  })

  it('accepts a porch a millimeter deeper than that', () => {
    const porch = bareThrough(rectangleOfDepth(SHALLOWEST_DEPTH_MM + ONE_MM))

    expect(checkedPorch(porch)).toEqual(porch)
  })

  it('refuses a porch a millimeter shallower than that', () => {
    const porch = bareThrough(rectangleOfDepth(SHALLOWEST_DEPTH_MM - ONE_MM))

    expect(() => checkedPorch(porch)).toThrow(COLUMN_LINE_RULE)
  })

  it('refuses a corner so near straight that its column line edges never meet', () => {
    const porch = bareThrough([
      { x: 0, y: -NEAR_STRAIGHT_DEPTH_MM },
      { x: SUPPORTED_EXTENT_MM, y: 0 },
      { x: 0, y: SLIVER_HEIGHT_MM },
      { x: -SUPPORTED_EXTENT_MM, y: 0 },
    ])

    expect(() => checkedPorch(porch)).toThrow(COLUMN_LINE_RULE)
  })
})

describe('checkedPorch supported extent boundary', () => {
  it.each([
    ['east', box({ x: 0, y: 0 }, { x: SUPPORTED_EXTENT_MM, y: PORCH_DEPTH_MM })],
    ['west', box({ x: -SUPPORTED_EXTENT_MM, y: 0 }, { x: 0, y: PORCH_DEPTH_MM })],
    ['north', box({ x: 0, y: 0 }, { x: PORCH_LENGTH_MM, y: SUPPORTED_EXTENT_MM })],
    ['south', box({ x: 0, y: -SUPPORTED_EXTENT_MM }, { x: PORCH_LENGTH_MM, y: 0 })],
  ])('accepts a corner exactly at the extent on the %s side', (_side, corners) => {
    const porch = bareThrough(corners)

    expect(checkedPorch(porch)).toEqual(porch)
  })

  it.each([
    ['east', box({ x: 0, y: 0 }, { x: SUPPORTED_EXTENT_MM + ONE_MM, y: PORCH_DEPTH_MM })],
    ['west', box({ x: -SUPPORTED_EXTENT_MM - ONE_MM, y: 0 }, { x: 0, y: PORCH_DEPTH_MM })],
    ['north', box({ x: 0, y: 0 }, { x: PORCH_LENGTH_MM, y: SUPPORTED_EXTENT_MM + ONE_MM })],
    ['south', box({ x: 0, y: -SUPPORTED_EXTENT_MM - ONE_MM }, { x: PORCH_LENGTH_MM, y: 0 })],
  ])('refuses a corner a millimeter beyond the extent on the %s side', (_side, corners) => {
    expect(() => checkedPorch(bareThrough(corners))).toThrow(EXTENT_RULE)
  })

  it('refuses a corner beyond the extent on a porch with a roof', () => {
    const porch = samplePorch({
      outline: samplePorch().outline.map((edge, index) =>
        index === 1 ? { ...edge, start: { x: SUPPORTED_EXTENT_MM + ONE_MM, y: 0 } } : edge,
      ),
      steps: [],
    })

    expect(() => checkedPorch(porch)).toThrow(/extent/i)
  })
})

describe('checkedPorch outline messages', () => {
  it('names a porch, not another owner, when the outline has too few edges', () => {
    const porch = bareThrough(rectangleOfDepth(SHALLOWEST_DEPTH_MM))
    const outline = porch.outline.slice(0, 2)

    expect(() => checkedPorch({ ...porch, outline })).toThrow('A porch needs at least three edges')
  })
})
