import { describe, it, expect, afterEach } from 'vitest'
import { screen, cleanup } from '@testing-library/react'
import { createSurfaceSelectionStore } from '../../../bridge'
import type { SurfaceRef } from '../../../core'
import { sampleRoof } from '../../../core/roof/roof-samples-test-support'
import {
  mansardDeckRoof,
  mansardRoof,
} from '../../../core/roof/two-plane-roof-samples-test-support'
import {
  METAL,
  exactTreatments,
  pressedOptions,
  renderSection,
} from './roof-finish-section-two-plane-test-support'

afterEach(cleanup)

const DECK: SurfaceRef = { kind: 'roof-deck', roofId: 'mansard-deck' }
const WHOLE_ROOF: SurfaceRef = { kind: 'roof-plane', roofId: 'mansard-deck' }

describe('RoofFinishSection of a roof with a deck', () => {
  it('offers no deck on a mansard whose upper planes slope', () => {
    renderSection(mansardRoof())

    expect(screen.queryByRole('button', { name: 'Deck' })).not.toBeInTheDocument()
  })

  it('offers no deck on a roof with no profile', () => {
    renderSection(sampleRoof())

    expect(screen.queryByRole('button', { name: 'Deck' })).not.toBeInTheDocument()
  })
})

describe('RoofFinishSection finish of a deck', () => {
  it('shows the finish of the whole roof on a deck with none of its own', () => {
    const store = createSurfaceSelectionStore()
    store.select(DECK)

    renderSection(mansardDeckRoof(), {
      store,
      treatmentFor: exactTreatments([[WHOLE_ROOF, METAL]]),
    })

    expect(screen.getByRole('radio', { name: 'Standing-seam metal' })).toBeChecked()
  })

  it('does not offer Same as the roof on a deck with no finish of its own', () => {
    const store = createSurfaceSelectionStore()
    store.select(DECK)

    renderSection(mansardDeckRoof(), {
      store,
      treatmentFor: exactTreatments([[WHOLE_ROOF, METAL]]),
    })

    expect(screen.queryByRole('button', { name: 'Same as the roof' })).not.toBeInTheDocument()
  })

  it.each([
    { name: 'a mansard whose upper planes slope', roof: mansardRoof(), roofId: 'mansard' },
    { name: 'a roof with no profile', roof: sampleRoof(), roofId: 'roof-sample' },
  ])('falls back to the whole roof when the active deck belongs to $name', ({ roof, roofId }) => {
    const store = createSurfaceSelectionStore()
    store.select({ kind: 'roof-deck', roofId })

    renderSection(roof, { store })

    expect(pressedOptions()).toEqual(['Whole roof'])
  })

  it('shows the whole roof as chosen when the active deck is of another roof', () => {
    const store = createSurfaceSelectionStore()
    store.select({ kind: 'roof-deck', roofId: 'another-roof' })

    renderSection(mansardDeckRoof(), { store })

    expect(pressedOptions()).toEqual(['Whole roof'])
  })
})
