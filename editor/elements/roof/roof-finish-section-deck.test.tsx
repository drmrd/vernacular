import { describe, it, expect, afterEach, vi } from 'vitest'
import { screen, cleanup, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { createSurfaceSelectionStore } from '../../../bridge'
import {
  assignSurfaceTreatment,
  clearSurfacePaint,
  type SurfaceRef,
  type ProjectCommand,
} from '../../../core'
import { sampleRoof } from '../../../core/roof/roof-samples-test-support'
import {
  gambrelDeckRoof,
  mansardDeckRoof,
  mansardRoof,
} from '../../../core/roof/two-plane-roof-samples-test-support'
import {
  METAL,
  SLATE,
  appliesTo,
  exactTreatments,
  optionLabels,
  pressedOptions,
  renderSection,
} from './roof-finish-section-two-plane-test-support'

afterEach(cleanup)

const DECK: SurfaceRef = { kind: 'roof-deck', roofId: 'mansard-deck' }
const WHOLE_ROOF: SurfaceRef = { kind: 'roof-plane', roofId: 'mansard-deck' }

describe('RoofFinishSection of a roof with a deck', () => {
  it('lists the lower planes of a decked mansard and then the deck, with no upper planes', () => {
    renderSection(mansardDeckRoof())

    expect(optionLabels()).toEqual([
      'Whole roof',
      'Plane 1 (lower)',
      'Plane 2 (lower)',
      'Plane 3 (lower)',
      'Plane 4 (lower)',
      'Deck',
    ])
  })

  it('lists one lower plane for each eave of a decked gambrel and then the deck', () => {
    renderSection(gambrelDeckRoof())

    expect(optionLabels()).toEqual(['Whole roof', 'Plane 1 (lower)', 'Plane 2 (lower)', 'Deck'])
  })

  it('offers no deck on a mansard whose upper planes slope', () => {
    renderSection(mansardRoof())

    expect(screen.queryByRole('button', { name: 'Deck' })).not.toBeInTheDocument()
  })

  it('offers no deck on a roof with no profile', () => {
    renderSection(sampleRoof())

    expect(screen.queryByRole('button', { name: 'Deck' })).not.toBeInTheDocument()
  })

  it('makes the deck of the roof the active surface when Deck is chosen', async () => {
    const user = userEvent.setup()
    const store = createSurfaceSelectionStore()

    renderSection(mansardDeckRoof(), { store })
    await user.click(within(appliesTo()).getByRole('button', { name: 'Deck' }))

    expect(store.getActiveSurface()).toEqual(DECK)
    expect(pressedOptions()).toEqual(['Deck'])
  })
})

describe('RoofFinishSection finish of a deck', () => {
  it('shows the deck as chosen, and only the deck, when the deck is the active surface', () => {
    const store = createSurfaceSelectionStore()
    store.select(DECK)

    renderSection(mansardDeckRoof(), { store })

    expect(pressedOptions()).toEqual(['Deck'])
  })

  it('shows the finish of the whole roof on a deck with none of its own', () => {
    const store = createSurfaceSelectionStore()
    store.select(DECK)

    renderSection(mansardDeckRoof(), {
      store,
      treatmentFor: exactTreatments([[WHOLE_ROOF, METAL]]),
    })

    expect(screen.getByRole('radio', { name: 'Standing-seam metal' })).toBeChecked()
  })

  it('assigns the finish to the deck alone when a roofing is chosen on it', async () => {
    const user = userEvent.setup()
    const dispatch = vi.fn<(command: ProjectCommand) => void>()
    const store = createSurfaceSelectionStore()
    store.select(DECK)

    renderSection(mansardDeckRoof(), { store, dispatch })
    await user.click(screen.getByRole('radio', { name: 'Slate' }))

    expect(dispatch).toHaveBeenCalledTimes(1)
    expect(dispatch.mock.calls[0]?.[0]?.params).toEqual(assignSurfaceTreatment(DECK, SLATE).params)
  })

  it('offers Same as the roof on a deck with its own finish and clears the deck alone', async () => {
    const user = userEvent.setup()
    const dispatch = vi.fn<(command: ProjectCommand) => void>()
    const store = createSurfaceSelectionStore()
    store.select(DECK)

    renderSection(mansardDeckRoof(), {
      store,
      dispatch,
      treatmentFor: exactTreatments([[DECK, SLATE]]),
    })
    await user.click(screen.getByRole('button', { name: 'Same as the roof' }))

    expect(dispatch).toHaveBeenCalledTimes(1)
    expect(dispatch.mock.calls[0]?.[0]?.type).toBe(clearSurfacePaint(DECK).type)
    expect(dispatch.mock.calls[0]?.[0]?.params).toEqual(clearSurfacePaint(DECK).params)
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

  it('falls back to the whole roof when the active deck belongs to a roof that lost its deck', () => {
    const store = createSurfaceSelectionStore()
    store.select({ kind: 'roof-deck', roofId: 'mansard' })

    renderSection(mansardRoof(), { store })

    expect(pressedOptions()).toEqual(['Whole roof'])
  })

  it('falls back to the whole roof when the active deck belongs to a roof with no profile', () => {
    const store = createSurfaceSelectionStore()
    store.select({ kind: 'roof-deck', roofId: 'roof-sample' })

    renderSection(sampleRoof(), { store })

    expect(pressedOptions()).toEqual(['Whole roof'])
  })

  it('shows the whole roof as chosen when the active deck is of another roof', () => {
    const store = createSurfaceSelectionStore()
    store.select({ kind: 'roof-deck', roofId: 'another-roof' })

    renderSection(mansardDeckRoof(), { store })

    expect(pressedOptions()).toEqual(['Whole roof'])
  })
})
