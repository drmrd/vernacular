import { afterEach, describe, expect, it, vi } from 'vitest'
import { cleanup, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { createSurfaceSelectionStore } from '../../../bridge'
import {
  assignSurfacePaint,
  clearSurfacePaint,
  solidTreatment,
  type SurfaceRef,
} from '../../../core'
import {
  PORCH_GUTTER,
  withPorchGutters,
} from '../../../core/porch/porch-gutter-samples-test-support'
import { samplePorch } from '../../../core/porch/porch-samples-test-support'
import { chosenSwatches, distinctSwatches } from '../chimney/chimney-inspector-test-support'
import { exactTreatments } from '../roof/roof-finish-section-two-plane-test-support'
import {
  activeStore,
  expectOneCommand,
  partButton,
  partLabels,
  pressedParts,
  pressedPlanes,
  renderSection,
} from './porch-finish-section-test-support'

afterEach(cleanup)

const porch = withPorchGutters(samplePorch(), { south: PORCH_GUTTER })
const LINING: SurfaceRef = { kind: 'porch-gutter', porchId: porch.id }
const ROOF: SurfaceRef = { kind: 'porch-roof', porchId: porch.id }
const SOUTH_PLANE: SurfaceRef = { kind: 'porch-roof', porchId: porch.id, edgeId: 'south' }
const [ROOF_COLOR, OTHER, LINING_COLOR] = distinctSwatches()
const PAINTED_ROOF: [SurfaceRef, ReturnType<typeof solidTreatment>] = [
  ROOF,
  solidTreatment(ROOF_COLOR.color, 'satin'),
]
const PAINTED_LINING: [SurfaceRef, ReturnType<typeof solidTreatment>] = [
  LINING,
  solidTreatment(LINING_COLOR.color, 'matte'),
]

function swatch(of: typeof OTHER): HTMLElement {
  return screen.getByRole('button', { name: of.name })
}

function clearButton(): HTMLElement | null {
  return screen.queryByRole('button', { name: /^Same as/ })
}

describe('the gutter lining of a porch in the Finish section', () => {
  it('is the last part, after the roof', () => {
    renderSection({ porch })

    expect(partLabels().slice(-2)).toEqual(['Roof', 'Gutter lining'])
  })

  it('is the one chosen part, with no roof plane or roofing, when it is active', () => {
    renderSection({ porch, store: activeStore(LINING) })

    expect(pressedParts()).toEqual(['Gutter lining'])
    expect(screen.queryByRole('group', { name: 'Roof plane' })).not.toBeInTheDocument()
    expect(screen.queryByRole('group', { name: 'Roofing' })).not.toBeInTheDocument()
  })

  it('becomes the active surface when it is pressed and takes a color on its own', async () => {
    const user = userEvent.setup()
    const dispatch = vi.fn()
    const store = createSurfaceSelectionStore()
    renderSection({ porch, store, dispatch })

    await user.click(partButton('Gutter lining'))

    expect(store.getActiveSurface()).toEqual(LINING)
    expect(dispatch).not.toHaveBeenCalled()
    await user.click(swatch(OTHER))
    expectOneCommand(dispatch, assignSurfacePaint(LINING, OTHER.color, 'matte'))
  })

  it('shows no color as chosen while it has none, whatever the roof has', () => {
    const treatmentFor = exactTreatments([PAINTED_ROOF])

    renderSection({ porch, store: activeStore(LINING), treatmentFor })

    expect(pressedParts()).toEqual(['Gutter lining'])
    expect(chosenSwatches()).toEqual([])
    expect(clearButton()).not.toBeInTheDocument()
  })

  it('shows its own color and goes back to its liner with one command', async () => {
    const user = userEvent.setup()
    const dispatch = vi.fn()
    const treatmentFor = exactTreatments([PAINTED_ROOF, PAINTED_LINING])
    renderSection({ porch, store: activeStore(LINING), dispatch, treatmentFor })

    expect(chosenSwatches()).toEqual([LINING_COLOR.name])
    await user.click(screen.getByRole('button', { name: 'Same as the liner' }))

    expectOneCommand(dispatch, clearSurfacePaint(LINING))
  })
})

describe('the roof of a porch with a gutter', () => {
  it('offers no way back to the liner while the whole roof is chosen', () => {
    const treatmentFor = exactTreatments([PAINTED_ROOF, PAINTED_LINING])

    renderSection({ porch, store: activeStore(ROOF), treatmentFor })

    expect(pressedParts()).toEqual(['Roof'])
    expect(chosenSwatches()).toEqual([ROOF_COLOR.name])
    expect(clearButton()).not.toBeInTheDocument()
  })

  it('stays chosen, with that plane, while one of its planes is active', () => {
    renderSection({ porch, store: activeStore(SOUTH_PLANE) })

    expect(pressedParts()).toEqual(['Roof'])
    expect(pressedPlanes()).toEqual(['South plane'])
  })
})
