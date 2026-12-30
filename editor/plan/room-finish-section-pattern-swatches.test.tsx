import { describe, it, expect, afterEach, vi } from 'vitest'
import { render, screen, cleanup } from '@testing-library/react'
import { SurfaceSelectionProvider, createSurfaceSelectionStore } from '../../bridge'
import {
  builtinFloorPatterns,
  colorFromHex,
  getEntry,
  motifUnitSize,
  patternTreatment,
} from '../../core'
import {
  differingSwatchBytes,
  recordSwatchPaints,
  swatchPixelsIn,
} from '../paint/pattern-swatch-test-support'
import { RoomFinishSection } from './room-finish-section'
import { RECORDED_ROOM } from './room-finish-section-fixtures-test-support'
import { noWallFaces } from './room-finish-section-test-support'

const PARQUET = getEntry(builtinFloorPatterns, 'parquet')!
const FLOOR_COLORS = [colorFromHex('#8a3b2e'), colorFromHex('#2f5d50')]

afterEach(() => {
  cleanup()
  vi.restoreAllMocks()
})

describe('RoomFinishSection pattern swatches', () => {
  it('draws the pattern of the floor in the colors stored with it', () => {
    const paints = recordSwatchPaints()
    const floorFinish = patternTreatment('parquet', motifUnitSize(PARQUET.motif), FLOOR_COLORS)

    render(
      <SurfaceSelectionProvider store={createSurfaceSelectionStore()}>
        <RoomFinishSection
          room={RECORDED_ROOM}
          treatmentFor={(ref) => (ref.kind === 'room-floor' ? floorFinish : undefined)}
          ownTreatmentFor={() => undefined}
          recent={[]}
          dispatch={vi.fn()}
          {...noWallFaces()}
        />
      </SurfaceSelectionProvider>,
    )

    const parquet = screen.getByRole<HTMLInputElement>('radio', { name: PARQUET.name })
    expect(parquet).toBeChecked()
    expect(differingSwatchBytes(paints, parquet, swatchPixelsIn(PARQUET, FLOOR_COLORS))).toBe(0)
  })
})
