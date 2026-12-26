import { describe, expect, it } from 'vitest'
import { colorFromHex } from '../color/color'
import {
  patternTreatment,
  solidTreatment,
  surfaceKey,
  type SurfaceRef,
  type SurfaceTreatment,
} from '../model/paint'
import { withFinishTints } from './finish-tints'
import type { PlacedPlanPrimitive } from './plan-primitive'

const DECK: SurfaceRef = { kind: 'porch-floor', porchId: 'porch-a' }
const OTHER_DECK: SurfaceRef = { kind: 'porch-floor', porchId: 'porch-b' }
const SAGE = colorFromHex('#9aa583')
const OAK = colorFromHex('#8a6240')
const GRAIN = colorFromHex('#6f4d31')

function placed(finish?: SurfaceRef): PlacedPlanPrimitive {
  return {
    nodeId: 'porch:porch-a',
    primitive: {
      shape: 'polygon',
      points: [
        { x: 0, y: 0 },
        { x: 2000, y: 0 },
        { x: 1000, y: 1500 },
      ],
      layer: 'belowWalls',
      style: { fill: 'surfaceFill', stroke: 'outline' },
      ...(finish && { finish }),
    },
  }
}

function paintOn(ref: SurfaceRef, treatment: SurfaceTreatment) {
  return { [surfaceKey(ref)]: treatment }
}

describe('withFinishTints', () => {
  it.each([
    ['a solid finish its color', solidTreatment(SAGE, 'matte'), SAGE.srgbHex],
    ['a pattern its base color', patternTreatment('plank', 150, [OAK, GRAIN]), OAK.srgbHex],
  ])('gives the primitive of a surface with %s', (_name, treatment, tint) => {
    const deck = placed(DECK)

    const tinted = withFinishTints([deck], paintOn(DECK, treatment))

    expect(tinted).toEqual([{ ...deck, primitive: { ...deck.primitive, tint } }])
    expect(deck.primitive).not.toHaveProperty('tint')
  })

  it('leaves an unpainted surface and a primitive with no finish as the same objects', () => {
    const unpainted = placed(OTHER_DECK)
    const plain = placed()

    const tinted = withFinishTints(
      [unpainted, placed(DECK), plain],
      paintOn(DECK, solidTreatment(SAGE, 'matte')),
    )

    expect(tinted[0]).toBe(unpainted)
    expect(tinted[2]).toBe(plain)
    expect(tinted[1]?.primitive.tint).toBe(SAGE.srgbHex)
  })

  it.each([
    ['there is no paint', undefined],
    ['only other surfaces are painted', paintOn(OTHER_DECK, solidTreatment(SAGE, 'matte'))],
  ])('returns the same array when %s', (_name, paint) => {
    const primitives = [placed(DECK), placed()]

    expect(withFinishTints(primitives, paint)).toBe(primitives)
  })
})
