import { afterEach, describe, expect, it, vi } from 'vitest'
import { cleanup, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { createSurfaceSelectionStore } from '../../../bridge'
import {
  assignSurfacePaint,
  builtinFloorPatterns,
  getEntry,
  motifUnitSize,
  patternTreatment,
  solidTreatment,
  type SurfaceRef,
  type SurfaceTreatment,
} from '../../../core'
import {
  porchWithoutRailing,
  samplePorch,
  stoop,
} from '../../../core/porch/porch-samples-test-support'
import { distinctSwatches } from '../chimney/chimney-inspector-test-support'
import { exactTreatments } from '../roof/roof-finish-section-two-plane-test-support'
import {
  activeStore,
  expectOneCommand,
  partButton,
  partLabels,
  pressedParts,
  renderSection,
} from './porch-finish-section-test-support'

afterEach(cleanup)

const [CHOSEN, OTHER] = distinctSwatches()
const EVERY_PART = [
  'Deck',
  'Base',
  'Steps',
  'Columns',
  'Piers',
  'Railing',
  'Trim',
  'Ceiling',
  'Roof',
]
const DECK: SurfaceRef = { kind: 'porch-floor', porchId: 'porch-sample' }
const COLUMNS: SurfaceRef = { kind: 'porch-part', porchId: 'porch-sample', part: 'columns' }
const RAILING: SurfaceRef = { kind: 'porch-part', porchId: 'porch-sample', part: 'railing' }
const SOUTH_PLANE: SurfaceRef = { kind: 'porch-roof', porchId: 'porch-sample', edgeId: 'south' }

function plankFinish(): SurfaceTreatment {
  const plank = getEntry(builtinFloorPatterns, 'plank')
  if (plank === undefined) throw new Error('plank is missing from the floor registry')
  return patternTreatment('plank', motifUnitSize(plank.motif), plank.colors)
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

  it('are the deck, the base, the steps, and the trim for a stoop', () => {
    renderSection({ porch: stoop() })

    expect(partLabels()).toEqual(['Deck', 'Base', 'Steps', 'Trim'])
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

  it('keep the sheen of the chosen part when its color changes', async () => {
    const user = userEvent.setup()
    const dispatch = vi.fn()
    const treatmentFor = exactTreatments([[COLUMNS, solidTreatment(CHOSEN.color, 'satin')]])
    renderSection({ store: activeStore(COLUMNS), dispatch, treatmentFor })

    await user.click(screen.getByRole('button', { name: OTHER.name }))

    expectOneCommand(dispatch, assignSurfacePaint(COLUMNS, OTHER.color, 'satin'))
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
