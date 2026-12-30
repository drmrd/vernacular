import { describe, it, expect, afterEach, vi } from 'vitest'
import { screen, cleanup } from '@testing-library/react'
import { createSurfaceSelectionStore } from '../../../bridge'
import {
  builtinRoofingPatterns,
  colorFromHex,
  getEntry,
  motifUnitSize,
  patternTreatment,
} from '../../../core'
import { sampleRoof } from '../../../core/roof/roof-samples-test-support'
import {
  differingSwatchBytes,
  recordSwatchPaints,
  swatchPixelsIn,
} from '../../paint/pattern-swatch-test-support'
import { exactTreatments, renderSection } from './roof-finish-section-two-plane-test-support'

const SLATE = getEntry(builtinRoofingPatterns, 'slate')!
const ROOF_COLORS = [colorFromHex('#8a3b2e'), colorFromHex('#2f5d50')]

afterEach(() => {
  cleanup()
  vi.restoreAllMocks()
})

describe('RoofFinishSection pattern swatches', () => {
  it('draws the roof finish of a plane without its own in the colors of the roof', () => {
    const paints = recordSwatchPaints()
    const store = createSurfaceSelectionStore()
    store.select({ kind: 'roof-plane', roofId: 'roof-sample', edgeId: 'south' })
    const roofFinish = patternTreatment('slate', motifUnitSize(SLATE.motif), ROOF_COLORS)

    renderSection(sampleRoof(), {
      store,
      treatmentFor: exactTreatments([[{ kind: 'roof-plane', roofId: 'roof-sample' }, roofFinish]]),
    })

    const slate = screen.getByRole<HTMLInputElement>('radio', { name: SLATE.name })
    expect(slate).toBeChecked()
    expect(differingSwatchBytes(paints, slate, swatchPixelsIn(SLATE, ROOF_COLORS))).toBe(0)
  })
})
