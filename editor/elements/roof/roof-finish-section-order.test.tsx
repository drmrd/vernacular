import { describe, it, afterEach, vi } from 'vitest'
import { render, screen, cleanup } from '@testing-library/react'
import { SurfaceSelectionProvider, createSurfaceSelectionStore } from '../../../bridge'
import {
  builtinRoofingPatterns,
  motifUnitSize,
  patternTreatment,
  surfaceKey,
  type SurfaceRef,
} from '../../../core'
import { sampleRoof } from '../../../core/roof/roof-samples-test-support'
import { expectInOrder } from '../../plan/document-order-test-support'
import { RoofFinishSection } from './roof-finish-section'

afterEach(cleanup)

const WHOLE_ROOF: SurfaceRef = { kind: 'roof-plane', roofId: 'roof-sample' }
const SOUTH_PLANE: SurfaceRef = { kind: 'roof-plane', roofId: 'roof-sample', edgeId: 'south' }
const PATTERN = Object.values(builtinRoofingPatterns.entries)[0]!
const PATTERNED = patternTreatment(PATTERN.id, motifUnitSize(PATTERN.motif), PATTERN.colors)

const group = (name: string) => screen.getByRole('group', { name })
const colorSearch = () => screen.getByLabelText('Search colors')

/** Shows `surface` as the active one, with a pattern stored for it and for nothing else. */
function renderPatterned(surface: SurfaceRef): void {
  const store = createSurfaceSelectionStore()
  store.select(surface)
  render(
    <SurfaceSelectionProvider store={store}>
      <RoofFinishSection
        roof={sampleRoof()}
        treatmentFor={(ref) => (surfaceKey(ref) === surfaceKey(surface) ? PATTERNED : undefined)}
        recent={[]}
        dispatch={vi.fn()}
      />
    </SurfaceSelectionProvider>,
  )
}

describe('the order of the pickers in the finish of a roof', () => {
  it('puts the pattern list before the color for the whole roof', () => {
    renderPatterned(WHOLE_ROOF)

    expectInOrder([group('Applies to'), group('Roofing'), colorSearch()])
  })

  it('does so for a plane with its own finish, with "Same as the roof" last', () => {
    renderPatterned(SOUTH_PLANE)

    expectInOrder([
      group('Applies to'),
      group('Roofing'),
      colorSearch(),
      screen.getByRole('button', { name: 'Same as the roof' }),
    ])
  })
})
