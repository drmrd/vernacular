import { describe, expect, it } from 'vitest'
import type { Roof } from '../model/roof'
import { roofBody } from './roof-body'
import { expectEaveEnds, type ExpectedEnd } from './roof-eave-ends-test-support'
import { roofEaves } from './roof-eaves'

/** Its two side edges meet 500 mm out from the eave, halfway to the eave line. */
const CUT_OFF_ROOF: Roof = {
  id: 'roof-cut-off',
  outline: [
    { id: 'eave', start: { x: 0, y: 0 }, kind: 'eave' },
    { id: 'right', start: { x: 1000, y: 0 }, kind: 'abutting' },
    { id: 'top', start: { x: 3000, y: 2000 }, kind: 'abutting' },
    { id: 'left', start: { x: -2000, y: 2000 }, kind: 'abutting' },
  ],
  pitch: 0.5,
  overhang: 1000,
  rakeOverhang: 0,
  plateHeight: 2700,
}
/** The plate height, less pitch 0.5 times the 1000 mm overhang, less the 200 mm roof thickness. */
const SOFFIT_MM = 2000
const PLATE_LINE_SURFACE_MM = 2700
/** The roof surface where the two side edges meet, 500 mm out from the plate line. */
const TIP_SURFACE_MM = 2450

const TIP = { x: 500, y: -500 }
const RIGHT_SIDE: ExpectedEnd = {
  edgeId: 'eave',
  kind: 'end',
  corners: [
    { ...TIP, height: SOFFIT_MM },
    { x: 1000, y: 0, height: SOFFIT_MM },
    { x: 1000, y: 0, height: PLATE_LINE_SURFACE_MM },
    { ...TIP, height: TIP_SURFACE_MM },
  ],
}
const LEFT_SIDE: ExpectedEnd = {
  edgeId: 'eave',
  kind: 'end',
  corners: [
    { x: 0, y: 0, height: SOFFIT_MM },
    { ...TIP, height: SOFFIT_MM },
    { ...TIP, height: TIP_SURFACE_MM },
    { x: 0, y: 0, height: PLATE_LINE_SURFACE_MM },
  ],
}

describe('an eave that its side edges cut off before its eave line', () => {
  const eaves = roofEaves(roofBody(CUT_OFF_ROOF, { defaultCeilingHeight: 2438 }))

  it('keeps one level soffit at the usual height and has no fascia', () => {
    expect(eaves.soffits).toHaveLength(1)
    expect(eaves.soffits[0]!.height).toBe(SOFFIT_MM)
    expect(eaves.soffits[0]!.corners).toHaveLength(3)
    expect(eaves.soffits[0]!.corners).toEqual(
      expect.arrayContaining([TIP, { x: 1000, y: 0 }, { x: 0, y: 0 }]),
    )
    expect(eaves.fascias).toEqual([])
  })

  it('closes each slanted side of the soffit up to the roof surface, facing out of the box', () => {
    expectEaveEnds(eaves.eaveEnds, [RIGHT_SIDE, LEFT_SIDE])
  })
})
