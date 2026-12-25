import { afterEach, describe, expect, it, vi } from 'vitest'
import { cleanup, render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import {
  SurfaceSelectionProvider,
  createSurfaceSelectionStore,
  type SurfaceSelectionStore,
} from '../../../bridge'
import {
  assignSurfacePaint,
  builtinFloorPatterns,
  createFloor,
  getEntry,
  motifUnitSize,
  patternTreatment,
  porchSceneNode,
  solidTreatment,
  surfaceKey,
  type Porch,
  type ProjectCommand,
  type SurfaceRef,
  type SurfaceTreatment,
} from '../../../core'
import {
  SAMPLE_PORCH_CONTEXT,
  porchWithoutRailing,
  porchWithoutRoof,
  samplePorch,
} from '../../../core/porch/porch-samples-test-support'
import { distinctSwatches } from '../chimney/chimney-inspector-test-support'
import { PorchFinishSection } from './porch-finish-section'

afterEach(cleanup)

const [CHOSEN] = distinctSwatches()
const EVERY_PART = ['Deck', 'Steps', 'Columns', 'Piers', 'Railing', 'Trim', 'Ceiling', 'Roof']
const DECK: SurfaceRef = { kind: 'porch-floor', porchId: 'porch-sample' }
const COLUMNS: SurfaceRef = { kind: 'porch-part', porchId: 'porch-sample', part: 'columns' }
const RAILING: SurfaceRef = { kind: 'porch-part', porchId: 'porch-sample', part: 'railing' }
const SOUTH_PLANE: SurfaceRef = { kind: 'porch-roof', porchId: 'porch-sample', edgeId: 'south' }

const floor = createFloor('Ground', { id: 'floor-1', ...SAMPLE_PORCH_CONTEXT.floor })

function stoop(): Porch {
  const porch = porchWithoutRoof()
  delete porch.supports
  delete porch.railing
  return porch
}

function plankFinish(): SurfaceTreatment {
  const plank = getEntry(builtinFloorPatterns, 'plank')
  if (plank === undefined) throw new Error('plank is missing from the floor registry')
  return patternTreatment('plank', motifUnitSize(plank.motif), plank.colors)
}

// Answers only for the exact surfaces given, like the project paint lookup: no fallback.
function exactTreatments(
  entries: [SurfaceRef, SurfaceTreatment][],
): (ref: SurfaceRef) => SurfaceTreatment | undefined {
  return (ref) => entries.find(([entry]) => surfaceKey(entry) === surfaceKey(ref))?.[1]
}

function activeStore(active?: SurfaceRef): SurfaceSelectionStore {
  const store = createSurfaceSelectionStore()
  if (active !== undefined) store.select(active)
  return store
}

interface SectionOptions {
  porch?: Porch
  store?: SurfaceSelectionStore
  dispatch?: (command: ProjectCommand) => void
  treatmentFor?: (ref: SurfaceRef) => SurfaceTreatment | undefined
}

function renderSection({
  porch = samplePorch(),
  store = createSurfaceSelectionStore(),
  dispatch = vi.fn(),
  treatmentFor = () => undefined,
}: SectionOptions = {}) {
  const node = porchSceneNode(porch, { floor, gradeElevation: SAMPLE_PORCH_CONTEXT.gradeElevation })
  return render(
    <SurfaceSelectionProvider store={store}>
      <PorchFinishSection
        porch={porch}
        node={node}
        treatmentFor={treatmentFor}
        recent={[]}
        dispatch={dispatch}
      />
    </SurfaceSelectionProvider>,
  )
}

function partButtons(): HTMLElement[] {
  return within(screen.getByRole('group', { name: 'Applies to' })).getAllByRole('button')
}

function partLabels(): (string | null)[] {
  return partButtons().map((button) => button.textContent)
}

function pressedParts(): (string | null)[] {
  return partButtons()
    .filter((button) => button.getAttribute('aria-pressed') === 'true')
    .map((button) => button.textContent)
}

function partButton(name: string): HTMLElement {
  return within(screen.getByRole('group', { name: 'Applies to' })).getByRole('button', { name })
}

function expectOneCommand(dispatch: ReturnType<typeof vi.fn>, expected: ProjectCommand) {
  expect(dispatch).toHaveBeenCalledTimes(1)
  const sent = dispatch.mock.calls[0]?.[0] as ProjectCommand
  expect(sent.type).toBe(expected.type)
  expect(sent.params).toEqual(expected.params)
}

describe('the parts the Finish section of a porch offers', () => {
  it('labels the section Finish', () => {
    renderSection()

    expect(screen.getByText('Finish')).toHaveClass('ds-section-label')
  })

  it('are one button for each part the porch draws, from the deck up to the roof', () => {
    renderSection()

    expect(partLabels()).toEqual(EVERY_PART)
  })

  it('are the deck, the steps, and the trim for a stoop', () => {
    renderSection({ porch: stoop() })

    expect(partLabels()).toEqual(['Deck', 'Steps', 'Trim'])
  })

  it('are not shown, nor is the section, for a porch that draws nothing', () => {
    const porch = samplePorch()

    const { container } = renderSection({
      porch: { ...porch, railing: { ...porch.railing, height: 0 } },
    })

    expect(container).toBeEmptyDOMElement()
  })
})

describe('the part the Finish section of a porch has chosen', () => {
  it.each<[string, SurfaceRef | undefined]>([
    ['no surface is active', undefined],
    [
      'the active surface is a part of another porch',
      { kind: 'porch-part', porchId: 'another-porch', part: 'columns' },
    ],
    ['the active surface is a house roof', { kind: 'roof-plane', roofId: 'roof-sample' }],
  ])('is the deck when %s', (_when, active) => {
    renderSection({ store: activeStore(active) })

    expect(pressedParts()).toEqual(['Deck'])
  })

  it.each<[string, SurfaceRef]>([
    ['Columns', COLUMNS],
    ['Roof', SOUTH_PLANE],
  ])('is %s when a surface of it is active', (label, active) => {
    renderSection({ store: activeStore(active) })

    expect(pressedParts()).toEqual([label])
  })

  it('is the deck when the porch no longer draws the active part', () => {
    renderSection({ porch: porchWithoutRailing(), store: activeStore(RAILING) })

    expect(pressedParts()).toEqual(['Deck'])
    expect(screen.getByRole('group', { name: 'Deck pattern' })).toBeInTheDocument()
  })

  it('becomes the active surface when it is pressed, with nothing dispatched', async () => {
    const user = userEvent.setup()
    const dispatch = vi.fn()
    const store = createSurfaceSelectionStore()
    renderSection({ store, dispatch })

    await user.click(partButton('Railing'))

    expect(store.getActiveSurface()).toEqual(RAILING)
    expect(pressedParts()).toEqual(['Railing'])
    expect(dispatch).not.toHaveBeenCalled()
  })
})

describe('the finish controls of a porch part', () => {
  it('give a color to the chosen part and to no other', async () => {
    const user = userEvent.setup()
    const dispatch = vi.fn()
    renderSection({ dispatch })

    await user.click(partButton('Columns'))
    await user.click(screen.getByRole('button', { name: CHOSEN.name }))

    expectOneCommand(dispatch, assignSurfacePaint(COLUMNS, CHOSEN.color, 'matte'))
  })

  it('show the color and the sheen of the chosen part and change its sheen', async () => {
    const user = userEvent.setup()
    const dispatch = vi.fn()
    const treatmentFor = exactTreatments([[COLUMNS, solidTreatment(CHOSEN.color, 'satin')]])
    renderSection({ store: activeStore(COLUMNS), dispatch, treatmentFor })
    const sheen = screen.getByRole('group', { name: 'Finish' })

    expect(screen.getByRole('button', { name: CHOSEN.name })).toHaveAttribute(
      'aria-pressed',
      'true',
    )
    expect(within(sheen).getByRole('radio', { name: 'Satin' })).toBeChecked()
    await user.click(within(sheen).getByRole('radio', { name: 'Gloss' }))

    expectOneCommand(dispatch, assignSurfacePaint(COLUMNS, CHOSEN.color, 'gloss'))
  })

  it('offer no sheen for a part with no finish', () => {
    renderSection({ store: activeStore(COLUMNS) })

    expect(screen.queryByRole('group', { name: 'Finish' })).not.toBeInTheDocument()
  })

  it('show the pattern of a patterned deck as chosen and offer no sheen for it', () => {
    renderSection({ treatmentFor: exactTreatments([[DECK, plankFinish()]]) })

    const patterns = screen.getByRole('group', { name: 'Deck pattern' })
    expect(within(patterns).getByRole('radio', { name: 'Wood plank' })).toBeChecked()
    expect(screen.queryByRole('group', { name: 'Finish' })).not.toBeInTheDocument()
  })

  it('offer floor patterns for the deck and roofing for the roof', async () => {
    const user = userEvent.setup()
    renderSection()

    expect(screen.getByRole('group', { name: 'Deck pattern' })).toBeInTheDocument()
    await user.click(partButton('Roof'))

    expect(screen.getByRole('group', { name: 'Roofing' })).toBeInTheDocument()
    expect(screen.queryByRole('group', { name: 'Deck pattern' })).not.toBeInTheDocument()
  })

  it('offer no patterns for the trim', () => {
    const trim: SurfaceRef = { kind: 'porch-part', porchId: 'porch-sample', part: 'trim' }

    renderSection({ store: activeStore(trim) })

    expect(screen.queryByRole('group', { name: 'Deck pattern' })).not.toBeInTheDocument()
    expect(screen.queryByRole('group', { name: 'Roofing' })).not.toBeInTheDocument()
  })
})
