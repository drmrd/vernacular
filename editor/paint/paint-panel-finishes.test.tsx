import { describe, it, expect, afterEach, vi } from 'vitest'
import { render, screen, cleanup } from '@testing-library/react'
import {
  colorFromHex,
  patternTreatment,
  surfaceKey,
  tiledImageTreatment,
  type PaintableSurface,
  type SurfaceRef,
  type SurfaceTreatment,
} from '../../core'
import { PaintPanel } from './paint-panel'
import { GRASS } from './texture-picker-test-support'

const WALL_REF: SurfaceRef = { kind: 'wall-face', wallId: 'wall-1', side: 'left' }
const SURFACES: readonly PaintableSurface[] = [
  { ref: WALL_REF, label: 'Wall 1 (side A)', group: 'wall' },
]

const BASE_COLOR = colorFromHex('#6f7d63')
const NEUTRAL_TINT = colorFromHex('#d8d4cc')

function paintHexOfWallWith(treatment: SurfaceTreatment): string | null {
  const treatmentFor = (ref: SurfaceRef): SurfaceTreatment | undefined =>
    surfaceKey(ref) === surfaceKey(WALL_REF) ? treatment : undefined
  render(
    <PaintPanel
      surfaces={SURFACES}
      activeSurface={null}
      treatmentFor={treatmentFor}
      recent={[]}
      onSelectSurface={vi.fn()}
      dispatch={vi.fn()}
    />,
  )
  return screen.getByRole('button', { name: 'Wall 1 (side A)' }).getAttribute('data-paint')
}

describe('PaintPanel surface finishes', () => {
  afterEach(cleanup)

  it('shows a surface with a pattern finish as painted in its base color', () => {
    const pattern = patternTreatment('herringbone', 1, [BASE_COLOR, colorFromHex('#ffffff')])

    expect(paintHexOfWallWith(pattern)).toBe(BASE_COLOR.srgbHex)
  })

  it('shows a surface with an untinted image finish as painted in the neutral tint', () => {
    const untinted = tiledImageTreatment(GRASS.reference, { tint: NEUTRAL_TINT })

    expect(paintHexOfWallWith(untinted)).toBe(NEUTRAL_TINT.srgbHex)
  })
})
