import { describe, expect, it } from 'vitest'
import { colorFromHex } from '../color/color'
import { solidTreatment, surfaceKey, type SurfaceRef } from '../model/paint'
import type { Project } from '../model/types'
import { surfaceDrawnAs } from './surface-drawn-as'

const OWN: SurfaceRef = { kind: 'roof-plane', roofId: 'roof-1', edgeId: 'south' }
const FALLBACK: SurfaceRef = { kind: 'roof-plane', roofId: 'roof-1' }
const TREATMENT = solidTreatment(colorFromHex('#aa5533'), 'matte')

function paintWith(...surfaces: SurfaceRef[]): NonNullable<Project['paint']> {
  return Object.fromEntries(surfaces.map((surface) => [surfaceKey(surface), TREATMENT]))
}

describe('surfaceDrawnAs', () => {
  it('is the own surface when the paint holds an entry for it', () => {
    expect(surfaceDrawnAs(paintWith(OWN, FALLBACK), OWN, FALLBACK)).toBe(OWN)
  })

  it('is the fallback when only the fallback has a paint entry', () => {
    expect(surfaceDrawnAs(paintWith(FALLBACK), OWN, FALLBACK)).toBe(FALLBACK)
  })

  it('is the own surface when neither surface has a paint entry', () => {
    expect(surfaceDrawnAs({}, OWN, FALLBACK)).toBe(OWN)
  })

  it('is the own surface when the project has no paint at all', () => {
    expect(surfaceDrawnAs(undefined, OWN, FALLBACK)).toBe(OWN)
  })

  it('is the own surface when no fallback is given', () => {
    expect(surfaceDrawnAs(paintWith(FALLBACK), OWN)).toBe(OWN)
  })
})
