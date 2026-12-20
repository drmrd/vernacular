import { describe, it, expect, afterEach } from 'vitest'
import { screen, cleanup, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { createSurfaceSelectionStore } from '../../../bridge'
import type { SurfaceRef } from '../../../core'
import { gambrelRoof, mansardRoof } from '../../../core/roof/two-plane-roof-samples-test-support'
import {
  SHINGLES,
  SLATE,
  appliesTo,
  exactTreatments,
  pressedOptions,
  renderSection,
} from './roof-finish-section-two-plane-test-support'

afterEach(cleanup)

const WHOLE_ROOF: SurfaceRef = { kind: 'roof-plane', roofId: 'mansard' }
const LOWER_SOUTH: SurfaceRef = { kind: 'roof-plane', roofId: 'mansard', edgeId: 'south' }
const UPPER_SOUTH: SurfaceRef = { kind: 'roof-plane', roofId: 'mansard', edgeId: 'south', tier: 1 }

describe('RoofFinishSection chosen plane of a two-plane roof', () => {
  it('shows the whole roof as chosen when the active upper plane is over an edge that is not an eave', () => {
    const store = createSurfaceSelectionStore()
    store.select({ ...UPPER_SOUTH, roofId: 'gambrel', edgeId: 'east' })

    renderSection(gambrelRoof(), { store })

    expect(pressedOptions()).toEqual(['Whole roof'])
  })

  it('shows the whole roof as chosen again when the roof is chosen after an upper plane', async () => {
    const user = userEvent.setup()
    const store = createSurfaceSelectionStore()
    store.select(UPPER_SOUTH)

    renderSection(mansardRoof(), { store })
    await user.click(within(appliesTo()).getByRole('button', { name: 'Whole roof' }))

    expect(pressedOptions()).toEqual(['Whole roof'])
    expect(store.getActiveSurface()).toEqual(WHOLE_ROOF)
  })
})

describe('RoofFinishSection finish of a lower plane under an upper plane with its own finish', () => {
  it('shows the finish of the lower plane when it is chosen', () => {
    const store = createSurfaceSelectionStore()
    store.select(LOWER_SOUTH)

    renderSection(mansardRoof(), {
      store,
      treatmentFor: exactTreatments([
        [LOWER_SOUTH, SLATE],
        [UPPER_SOUTH, SHINGLES],
      ]),
    })

    expect(screen.getByRole('radio', { name: 'Slate' })).toBeChecked()
    expect(screen.getByRole('radio', { name: 'Wood shingles' })).not.toBeChecked()
  })
})
