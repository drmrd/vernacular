import { describe, expect, it } from 'vitest'
import type { Porch, PorchEdge } from '../model/porch'
import { wrapAroundPorch } from './porch-inside-corner-samples-test-support'
import { checkedPorch } from './porch-rules'

const THIN_PORCH_ID = 'porch-thin'
const NO_ROOF_BODY = `Porch ${THIN_PORCH_ID} has an edge with no roof body: the outline is too thin there to give a roof`

/** An L of open edges: a south arm 2000 deep, or 1 mm deep, and a west arm `westWidth` wide. */
function lPorch({ southDepth, westWidth }: { southDepth: number; westWidth: number }): Porch {
  const corners = [
    { x: 0, y: 0 },
    { x: 5000, y: 0 },
    { x: 5000, y: southDepth },
    { x: westWidth, y: southDepth },
    { x: westWidth, y: 5000 },
    { x: 0, y: 5000 },
  ]
  const outline: PorchEdge[] = corners.map((start, index) => ({
    id: `edge-${index}`,
    start,
    kind: 'open',
  }))
  return { ...wrapAroundPorch(), id: THIN_PORCH_ID, outline }
}

function withoutRoof(porch: Porch): Porch {
  const bare = { ...porch }
  delete bare.roof
  return bare
}

describe('checkedPorch of a roofed porch with an edge that has no roof body along it', () => {
  it('refuses an L whose two arms are 1 mm wide, which has no roof body at all', () => {
    expect(() => checkedPorch(lPorch({ southDepth: 1, westWidth: 1 }))).toThrow(NO_ROOF_BODY)
  })

  it('refuses an L with an arm 1 mm wide, which has a roof body over the other arm only', () => {
    expect(() => checkedPorch(lPorch({ southDepth: 2000, westWidth: 1 }))).toThrow(NO_ROOF_BODY)
  })

  it('accepts the L with two arms 1 mm wide when it has no roof', () => {
    const porch = withoutRoof(lPorch({ southDepth: 1, westWidth: 1 }))

    expect(checkedPorch(porch)).toEqual(porch)
  })

  it('accepts an L with an arm 50 mm wide and a roof', () => {
    const porch = lPorch({ southDepth: 2000, westWidth: 50 })

    expect(checkedPorch(porch)).toEqual(porch)
  })
})
