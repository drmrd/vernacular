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
import { gambrelRoof, mansardRoof } from '../../../core/roof/two-plane-roof-samples-test-support'
import {
  METAL,
  SHINGLES,
  SLATE,
  appliesTo,
  exactTreatments,
  optionLabels,
  pressedOptions,
  renderSection,
} from './roof-finish-section-two-plane-test-support'

afterEach(cleanup)

const WHOLE_ROOF: SurfaceRef = { kind: 'roof-plane', roofId: 'mansard' }
const LOWER_SOUTH: SurfaceRef = { kind: 'roof-plane', roofId: 'mansard', edgeId: 'south' }
const UPPER_SOUTH: SurfaceRef = { kind: 'roof-plane', roofId: 'mansard', edgeId: 'south', tier: 1 }
const UPPER_NORTH: SurfaceRef = { kind: 'roof-plane', roofId: 'mansard', edgeId: 'north', tier: 1 }

describe('RoofFinishSection of a two-plane roof', () => {
  it('lists the lower planes and then the upper planes of a mansard, one for each eave', () => {
    renderSection(mansardRoof())

    expect(optionLabels()).toEqual([
      'Whole roof',
      'Plane 1 (lower)',
      'Plane 2 (lower)',
      'Plane 3 (lower)',
      'Plane 4 (lower)',
      'Plane 1 (upper)',
      'Plane 2 (upper)',
      'Plane 3 (upper)',
      'Plane 4 (upper)',
    ])
  })

  it('lists one lower and one upper plane for each eave of a gambrel, not for its gable ends', () => {
    renderSection(gambrelRoof())

    expect(optionLabels()).toEqual([
      'Whole roof',
      'Plane 1 (lower)',
      'Plane 2 (lower)',
      'Plane 1 (upper)',
      'Plane 2 (upper)',
    ])
  })

  it('makes the upper plane over the north eave the active surface when Plane 3 (upper) is chosen', async () => {
    const user = userEvent.setup()
    const store = createSurfaceSelectionStore()

    renderSection(mansardRoof(), { store })
    await user.click(within(appliesTo()).getByRole('button', { name: 'Plane 3 (upper)' }))

    expect(store.getActiveSurface()).toEqual(UPPER_NORTH)
  })

  it('makes the lower plane over the north eave the active surface, with no tier, when Plane 3 (lower) is chosen', async () => {
    const user = userEvent.setup()
    const store = createSurfaceSelectionStore()

    renderSection(mansardRoof(), { store })
    await user.click(within(appliesTo()).getByRole('button', { name: 'Plane 3 (lower)' }))

    expect(store.getActiveSurface()).toEqual({
      kind: 'roof-plane',
      roofId: 'mansard',
      edgeId: 'north',
    })
    expect(store.getActiveSurface()).not.toHaveProperty('tier')
  })
})

describe('RoofFinishSection chosen plane of a two-plane roof', () => {
  it.each([
    ['the lower plane', LOWER_SOUTH, 'Plane 1 (lower)'],
    ['the upper plane', UPPER_SOUTH, 'Plane 1 (upper)'],
  ])('shows only %s over the active edge as chosen', (_name, active, label) => {
    const store = createSurfaceSelectionStore()
    store.select(active)

    renderSection(mansardRoof(), { store })

    expect(pressedOptions()).toEqual([label])
  })

  it('shows the whole roof as chosen when the active upper plane is over an edge that is not an eave', () => {
    const store = createSurfaceSelectionStore()
    store.select({ ...UPPER_SOUTH, edgeId: 'east' })

    renderSection(gambrelRoof(), { store })

    expect(pressedOptions()).toEqual(['Whole roof'])
  })

  it('falls back to the whole roof when the active upper plane is of a tier the roof does not have', () => {
    const store = createSurfaceSelectionStore()
    store.select({ ...UPPER_SOUTH, tier: 2 })

    renderSection(mansardRoof(), { store })

    expect(pressedOptions()).toEqual(['Whole roof'])
  })

  it('falls back to the whole roof when the roof lost its profile under an active upper plane', () => {
    const store = createSurfaceSelectionStore()
    store.select({ ...UPPER_SOUTH, roofId: 'roof-sample' })

    renderSection(sampleRoof(), { store })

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

describe('RoofFinishSection finish of an upper plane', () => {
  it('shows the finish of the upper plane, not the finish of the lower plane under it', () => {
    const store = createSurfaceSelectionStore()
    store.select(UPPER_SOUTH)

    renderSection(mansardRoof(), {
      store,
      treatmentFor: exactTreatments([
        [LOWER_SOUTH, SLATE],
        [UPPER_SOUTH, SHINGLES],
      ]),
    })

    expect(screen.getByRole('radio', { name: 'Wood shingles' })).toBeChecked()
    expect(screen.getByRole('radio', { name: 'Slate' })).not.toBeChecked()
  })

  it('shows the finish of the lower plane when it is chosen, though the upper plane has its own', () => {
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

  it('shows the finish of the whole roof on an upper plane with none of its own, not that of the plane below', () => {
    const store = createSurfaceSelectionStore()
    store.select(UPPER_SOUTH)

    renderSection(mansardRoof(), {
      store,
      treatmentFor: exactTreatments([
        [WHOLE_ROOF, METAL],
        [LOWER_SOUTH, SLATE],
      ]),
    })

    expect(screen.getByRole('radio', { name: 'Standing-seam metal' })).toBeChecked()
    expect(screen.getByRole('radio', { name: 'Slate' })).not.toBeChecked()
  })

  it('assigns the finish to the upper plane alone when a roofing is chosen on it', async () => {
    const user = userEvent.setup()
    const dispatch = vi.fn<(command: ProjectCommand) => void>()
    const store = createSurfaceSelectionStore()
    store.select(UPPER_SOUTH)

    renderSection(mansardRoof(), { store, dispatch })
    await user.click(screen.getByRole('radio', { name: 'Wood shingles' }))

    expect(dispatch).toHaveBeenCalledTimes(1)
    expect(dispatch.mock.calls[0]?.[0]?.params).toEqual(
      assignSurfaceTreatment(UPPER_SOUTH, SHINGLES).params,
    )
  })

  it('offers Same as the roof on an upper plane with its own finish and clears that plane alone', async () => {
    const user = userEvent.setup()
    const dispatch = vi.fn<(command: ProjectCommand) => void>()
    const store = createSurfaceSelectionStore()
    store.select(UPPER_SOUTH)

    renderSection(mansardRoof(), {
      store,
      dispatch,
      treatmentFor: exactTreatments([[UPPER_SOUTH, SHINGLES]]),
    })
    await user.click(screen.getByRole('button', { name: 'Same as the roof' }))

    expect(dispatch).toHaveBeenCalledTimes(1)
    expect(dispatch.mock.calls[0]?.[0]?.params).toEqual(clearSurfacePaint(UPPER_SOUTH).params)
  })

  it('does not offer Same as the roof on an upper plane when only the lower plane under it has a finish', () => {
    const store = createSurfaceSelectionStore()
    store.select(UPPER_SOUTH)

    renderSection(mansardRoof(), {
      store,
      treatmentFor: exactTreatments([[LOWER_SOUTH, SLATE]]),
    })

    expect(screen.queryByRole('button', { name: 'Same as the roof' })).not.toBeInTheDocument()
  })
})
