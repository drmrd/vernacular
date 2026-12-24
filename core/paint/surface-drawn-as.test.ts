import { describe, expect, it } from 'vitest'
import { colorFromHex } from '../color/color'
import { solidTreatment, surfaceKey, type SurfaceRef } from '../model/paint'
import type { Project } from '../model/types'
import { surfaceDrawnAs, type SurfaceDrawList } from './surface-drawn-as'

const FIRST: SurfaceRef = { kind: 'roof-plane', roofId: 'roof-1', edgeId: 'south', tier: 1 }
const SECOND: SurfaceRef = { kind: 'roof-plane', roofId: 'roof-1', edgeId: 'south' }
const THIRD: SurfaceRef = { kind: 'roof-plane', roofId: 'roof-1' }
const SURFACES: SurfaceDrawList = [FIRST, SECOND, THIRD]
const TREATMENT = solidTreatment(colorFromHex('#aa5533'), 'matte')

function paintWith(...surfaces: SurfaceRef[]): NonNullable<Project['paint']> {
  return Object.fromEntries(surfaces.map((surface) => [surfaceKey(surface), TREATMENT]))
}

describe('surfaceDrawnAs', () => {
  it.each<readonly [string, SurfaceRef[], SurfaceRef]>([
    ['only the first surface', [FIRST], FIRST],
    ['only the second surface', [SECOND], SECOND],
    ['only the third surface', [THIRD], THIRD],
    ['every surface', [THIRD, SECOND, FIRST], FIRST],
    ['the second and third surfaces', [THIRD, SECOND], SECOND],
  ])(
    'is the first painted surface of the list when the paint covers %s',
    (_label, painted, drawn) => {
      expect(surfaceDrawnAs(paintWith(...painted), SURFACES)).toBe(drawn)
    },
  )

  it('is the first surface of the list when no surface of it has a paint entry', () => {
    expect(surfaceDrawnAs({}, SURFACES)).toBe(FIRST)
  })

  it('is the first surface of the list when the project has no paint at all', () => {
    expect(surfaceDrawnAs(undefined, SURFACES)).toBe(FIRST)
  })

  it('is the one surface of a list of one, whatever else is painted', () => {
    expect(surfaceDrawnAs(paintWith(SECOND), [FIRST])).toBe(FIRST)
  })
})
