import { describe, it, expect, afterEach, vi } from 'vitest'
import { render, screen, cleanup, act, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import {
  SurfaceSelectionProvider,
  createSurfaceSelectionStore,
  type SurfaceSelectionStore,
} from '../../../bridge'
import {
  assignSurfaceTreatment,
  builtinRoofingPatterns,
  getEntry,
  motifUnitSize,
  patternTreatment,
  type Command,
  type Roof,
} from '../../../core'
import { GABLE_KINDS, sampleRoof } from '../../../core/roof/roof-samples-test-support'
import { GRASS, withInstalledTextures } from '../../paint/texture-picker-test-support'
import { RoofFinishSection } from './roof-finish-section'

afterEach(cleanup)

const SHINGLES = getEntry(builtinRoofingPatterns, 'wood-shingles')
const SHINGLE_SCALE_MM = SHINGLES ? motifUnitSize(SHINGLES.motif) : 0

interface SectionOptions {
  roof?: Roof
  store?: SurfaceSelectionStore
  dispatch?: (command: Command) => void
}

function sectionElement({
  roof = sampleRoof(),
  store = createSurfaceSelectionStore(),
  dispatch = vi.fn(),
}: SectionOptions = {}) {
  return (
    <SurfaceSelectionProvider store={store}>
      <RoofFinishSection
        roof={roof}
        treatmentFor={() => undefined}
        recent={[]}
        dispatch={dispatch}
      />
    </SurfaceSelectionProvider>
  )
}

function renderSection(options: SectionOptions = {}) {
  return render(sectionElement(options))
}

function appliesTo() {
  return screen.getByRole('group', { name: 'Applies to' })
}

function optionLabels(): (string | null)[] {
  return within(appliesTo())
    .getAllByRole('button')
    .map((button) => button.textContent)
}

function pressedOptions(): (string | null)[] {
  return within(appliesTo())
    .getAllByRole('button')
    .filter((button) => button.getAttribute('aria-pressed') === 'true')
    .map((button) => button.textContent)
}

describe('RoofFinishSection', () => {
  it('labels the section Finish', () => {
    renderSection()

    expect(screen.getByText('Finish')).toHaveClass('ds-section-label')
  })

  it('offers the whole roof and one plane per eave of a gable roof, not one per gable end', () => {
    renderSection({ roof: sampleRoof(GABLE_KINDS) })

    expect(optionLabels()).toEqual(['Whole roof', 'Plane 1', 'Plane 2'])
  })

  it('offers the whole roof and four planes for a hip roof', () => {
    renderSection({ roof: sampleRoof() })

    expect(optionLabels()).toEqual(['Whole roof', 'Plane 1', 'Plane 2', 'Plane 3', 'Plane 4'])
  })

  it('shows the whole roof as chosen when no surface is active', () => {
    renderSection()

    expect(pressedOptions()).toEqual(['Whole roof'])
  })

  it('shows the whole roof as chosen when the active surface is a plane of another roof', () => {
    const store = createSurfaceSelectionStore()
    store.select({ kind: 'roof-plane', roofId: 'another-roof', edgeId: 'north' })

    renderSection({ store })

    expect(pressedOptions()).toEqual(['Whole roof'])
  })

  it('shows the plane over the active eave edge as chosen', () => {
    const store = createSurfaceSelectionStore()
    store.select({ kind: 'roof-plane', roofId: 'roof-sample', edgeId: 'north' })

    renderSection({ roof: sampleRoof(GABLE_KINDS), store })

    expect(pressedOptions()).toEqual(['Plane 2'])
  })

  it('shows the whole roof as chosen when the active plane is over a gable edge', () => {
    const store = createSurfaceSelectionStore()
    store.select({ kind: 'roof-plane', roofId: 'roof-sample', edgeId: 'east' })

    renderSection({ roof: sampleRoof(GABLE_KINDS), store })

    expect(pressedOptions()).toEqual(['Whole roof'])
  })

  it('shows the whole roof as chosen when the active plane edge is not in the outline', () => {
    const store = createSurfaceSelectionStore()
    store.select({ kind: 'roof-plane', roofId: 'roof-sample', edgeId: 'no-such-edge' })

    renderSection({ store })

    expect(pressedOptions()).toEqual(['Whole roof'])
  })

  it('assigns wood shingles to the whole roof when the active plane is over a gable edge', async () => {
    const user = userEvent.setup()
    const dispatch = vi.fn()
    const store = createSurfaceSelectionStore()
    store.select({ kind: 'roof-plane', roofId: 'roof-sample', edgeId: 'east' })

    renderSection({ roof: sampleRoof(GABLE_KINDS), store, dispatch })
    await user.click(screen.getByRole('radio', { name: 'Wood shingles' }))

    const sent = dispatch.mock.calls[0]?.[0] as Command
    expect(sent.params).toEqual(
      assignSurfaceTreatment(
        { kind: 'roof-plane', roofId: 'roof-sample' },
        patternTreatment('wood-shingles', SHINGLE_SCALE_MM, SHINGLES?.colors ?? []),
      ).params,
    )
  })

  it('follows the active surface when it changes to the whole roof', () => {
    const store = createSurfaceSelectionStore()
    store.select({ kind: 'roof-plane', roofId: 'roof-sample', edgeId: 'south' })
    renderSection({ store })
    expect(pressedOptions()).toEqual(['Plane 1'])

    act(() => store.select({ kind: 'roof-plane', roofId: 'roof-sample' }))

    expect(pressedOptions()).toEqual(['Whole roof'])
  })

  it('makes the plane over the second eave the active surface when Plane 2 is chosen', async () => {
    const user = userEvent.setup()
    const store = createSurfaceSelectionStore()

    renderSection({ roof: sampleRoof(GABLE_KINDS), store })
    await user.click(within(appliesTo()).getByRole('button', { name: 'Plane 2' }))

    expect(store.getActiveSurface()).toEqual({
      kind: 'roof-plane',
      roofId: 'roof-sample',
      edgeId: 'north',
    })
  })

  it('makes the roof without an edge the active surface when Whole roof is chosen', async () => {
    const user = userEvent.setup()
    const store = createSurfaceSelectionStore()
    store.select({ kind: 'roof-plane', roofId: 'roof-sample', edgeId: 'south' })

    renderSection({ store })
    await user.click(within(appliesTo()).getByRole('button', { name: 'Whole roof' }))

    expect(store.getActiveSurface()).toEqual({ kind: 'roof-plane', roofId: 'roof-sample' })
  })

  it('assigns wood shingles to the whole roof when the shingles radio is chosen', async () => {
    const user = userEvent.setup()
    const dispatch = vi.fn()

    renderSection({ dispatch })
    await user.click(screen.getByRole('radio', { name: 'Wood shingles' }))

    const expected = assignSurfaceTreatment(
      { kind: 'roof-plane', roofId: 'roof-sample' },
      patternTreatment('wood-shingles', SHINGLE_SCALE_MM, SHINGLES?.colors ?? []),
    )
    const sent = dispatch.mock.calls[0]?.[0] as Command
    expect(dispatch).toHaveBeenCalledTimes(1)
    expect(sent.type).toBe(expected.type)
    expect(sent.params).toEqual(expected.params)
  })

  it('offers the roofing patterns but no installed textures', async () => {
    render(withInstalledTextures([GRASS], sectionElement()))

    expect(screen.getByRole('group', { name: 'Roofing' })).toBeInTheDocument()
    await act(async () => {
      await new Promise((resolve) => setTimeout(resolve, 0))
    })
    expect(screen.queryByRole('radio', { name: GRASS.name })).not.toBeInTheDocument()
  })
})
