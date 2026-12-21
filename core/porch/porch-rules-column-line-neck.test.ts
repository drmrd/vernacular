import { describe, expect, it } from 'vitest'
import type { Porch, PorchEdge } from '../model/porch'
import type { Point } from '../model/types'
import { SAMPLE_SUPPORTS, wrapAroundPorch } from './porch-inside-corner-samples-test-support'
import { checkedPorch } from './porch-rules'

const CROSSING_COLUMN_LINE = 'The column line of a porch must not cross or touch itself'

/**
 * A Z of open edges: a block [0, 5000] by [0, 2000] and a block [5000 - neck, 10000] by [2000, 4000]
 * that meet across a neck as wide as `neck`. The piers are 300 wide, so the column line runs 150
 * inside the outline and the two sides of the neck are `neck - 300` apart.
 */
function zPorch(
  neck: number,
  { roofed, supported }: { roofed: boolean; supported: boolean },
): Porch {
  const corners: Point[] = [
    { x: 0, y: 0 },
    { x: 5000, y: 0 },
    { x: 5000, y: 2000 },
    { x: 10000, y: 2000 },
    { x: 10000, y: 4000 },
    { x: 5000 - neck, y: 4000 },
    { x: 5000 - neck, y: 2000 },
    { x: 0, y: 2000 },
  ]
  const outline: PorchEdge[] = corners.map((start, index) => ({
    id: `edge-${index}`,
    start,
    kind: 'open',
  }))
  const porch: Porch = { ...wrapAroundPorch(), outline }
  if (!roofed) delete porch.roof
  if (supported) return { ...porch, supports: SAMPLE_SUPPORTS }
  return porch
}

const NECK_FROM_ONE_PIER_WIDTH_DOWN_MM = [300, 290, 100]
const NECK_WIDER_THAN_ONE_PIER_WIDTH_MM = [400, 301]
const WITH_AND_WITHOUT_A_ROOF: [string, boolean][] = [
  ['with a roof', true],
  ['with no roof', false],
]

describe('checkedPorch of a porch with supports whose neck is a pier width wide or narrower', () => {
  describe.each(NECK_FROM_ONE_PIER_WIDTH_DOWN_MM)('with a neck of %i mm', (neck) => {
    it.each(WITH_AND_WITHOUT_A_ROOF)('is refused %s', (_roof, roofed) => {
      expect(() => checkedPorch(zPorch(neck, { roofed, supported: true }))).toThrow(
        CROSSING_COLUMN_LINE,
      )
    })
  })

  describe.each(NECK_WIDER_THAN_ONE_PIER_WIDTH_MM)('with a neck of %i mm', (neck) => {
    it.each(WITH_AND_WITHOUT_A_ROOF)('is accepted %s', (_roof, roofed) => {
      const porch = zPorch(neck, { roofed, supported: true })

      expect(checkedPorch(porch)).toEqual(porch)
    })
  })

  it('accepts the same narrow neck when the porch has no supports', () => {
    const porch = zPorch(100, { roofed: false, supported: false })

    expect(checkedPorch(porch)).toEqual(porch)
  })
})
