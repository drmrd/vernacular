import { afterEach, describe, expect, it, vi } from 'vitest'
import { cleanup, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { createSurfaceSelectionStore } from '../../../bridge'
import {
  assignSurfacePaint,
  clearSurfacePaint,
  solidTreatment,
  type SurfaceRef,
} from '../../../core'
import { samplePorch } from '../../../core/porch/porch-samples-test-support'
import { chosenSwatches, distinctSwatches } from '../chimney/chimney-inspector-test-support'
import { exactTreatments } from '../roof/roof-finish-section-two-plane-test-support'
import {
  activeStore,
  expectOneCommand,
  partButton,
  pressedParts,
  renderSection,
} from './porch-finish-section-test-support'

afterEach(cleanup)

const [TRIM_COLOR, OTHER, OWN_COLOR] = distinctSwatches()
const DECK: SurfaceRef = { kind: 'porch-floor', porchId: 'porch-sample' }
const BASE: SurfaceRef = { kind: 'porch-part', porchId: 'porch-sample', part: 'base' }
const TRIM: SurfaceRef = { kind: 'porch-part', porchId: 'porch-sample', part: 'trim' }
const COLUMNS: SurfaceRef = { kind: 'porch-part', porchId: 'porch-sample', part: 'columns' }
const PAINTED_TRIM: [SurfaceRef, ReturnType<typeof solidTreatment>] = [
  TRIM,
  solidTreatment(TRIM_COLOR.color, 'satin'),
]

function swatch(of: typeof TRIM_COLOR): HTMLElement {
  return screen.getByRole('button', { name: of.name })
}

function clearButton(): HTMLElement | null {
  return screen.queryByRole('button', { name: /^Same as/ })
}

describe('the base of a porch deck in the Finish section', () => {
  it('is the chosen part, with no deck pattern, when it is the active surface', () => {
    renderSection({ store: activeStore(BASE) })

    expect(pressedParts()).toEqual(['Base'])
    expect(screen.queryByRole('group', { name: 'Deck pattern' })).not.toBeInTheDocument()
  })

  it('becomes the active surface when it is pressed and takes a color on its own', async () => {
    const user = userEvent.setup()
    const dispatch = vi.fn()
    const store = createSurfaceSelectionStore()
    renderSection({ store, dispatch })

    await user.click(partButton('Base'))

    expect(store.getActiveSurface()).toEqual(BASE)
    expect(dispatch).not.toHaveBeenCalled()
    await user.click(swatch(OTHER))
    expectOneCommand(dispatch, assignSurfacePaint(BASE, OTHER.color, 'matte'))
  })
})

describe('the base of a wood porch deck', () => {
  it('shows the finish of the trim while it has none of its own, and keeps its sheen', async () => {
    const user = userEvent.setup()
    const dispatch = vi.fn()
    const treatmentFor = exactTreatments([PAINTED_TRIM])
    renderSection({ store: activeStore(BASE), dispatch, treatmentFor })
    const sheen = screen.getByRole('group', { name: 'Finish' })

    expect(pressedParts()).toEqual(['Base'])
    expect(chosenSwatches()).toEqual([TRIM_COLOR.name])
    expect(within(sheen).getByRole('radio', { name: 'Satin' })).toBeChecked()
    expect(clearButton()).not.toBeInTheDocument()
    await user.click(swatch(OTHER))

    expectOneCommand(dispatch, assignSurfacePaint(BASE, OTHER.color, 'satin'))
  })

  it('shows its own color and goes back to the trim with one command', async () => {
    const user = userEvent.setup()
    const dispatch = vi.fn()
    const treatmentFor = exactTreatments([
      PAINTED_TRIM,
      [BASE, solidTreatment(OWN_COLOR.color, 'matte')],
    ])
    renderSection({ store: activeStore(BASE), dispatch, treatmentFor })

    expect(chosenSwatches()).toEqual([OWN_COLOR.name])
    await user.click(screen.getByRole('button', { name: 'Same as the trim' }))

    expectOneCommand(dispatch, clearSurfacePaint(BASE))
  })

  it('does not take the finish of a painted deck', () => {
    const treatmentFor = exactTreatments([[DECK, solidTreatment(TRIM_COLOR.color, 'satin')]])

    renderSection({ store: activeStore(BASE), treatmentFor })

    expect(pressedParts()).toEqual(['Base'])
    expect(chosenSwatches()).toEqual([])
    expect(screen.queryByRole('group', { name: 'Finish' })).not.toBeInTheDocument()
    expect(clearButton()).not.toBeInTheDocument()
  })
})

describe('the finish of the trim on a wood porch', () => {
  it.each([
    ['steps', 'Steps'],
    ['columns', 'Columns'],
    ['piers', 'Piers'],
    ['railing', 'Railing'],
  ] as const)('is not borrowed by the %s', (part, label) => {
    const active: SurfaceRef = { kind: 'porch-part', porchId: 'porch-sample', part }
    const treatmentFor = exactTreatments([PAINTED_TRIM])

    renderSection({ store: activeStore(active), treatmentFor })

    expect(pressedParts()).toEqual([label])
    expect(chosenSwatches()).toEqual([])
    expect(clearButton()).not.toBeInTheDocument()
  })

  it.each([
    { on: 'the trim itself', label: 'Trim', active: TRIM, shown: TRIM_COLOR },
    {
      on: 'columns with a finish of their own',
      label: 'Columns',
      active: COLUMNS,
      shown: OWN_COLOR,
    },
  ])('is no way back that is offered on $on', ({ label, active, shown }) => {
    const treatmentFor = exactTreatments([
      PAINTED_TRIM,
      [COLUMNS, solidTreatment(OWN_COLOR.color, 'matte')],
    ])

    renderSection({ store: activeStore(active), treatmentFor })

    expect(pressedParts()).toEqual([label])
    expect(chosenSwatches()).toEqual([shown.name])
    expect(clearButton()).not.toBeInTheDocument()
  })
})

describe.each(['masonry', 'stone'])('the base of a %s porch deck', (deckMaterial) => {
  const porch = samplePorch({ deckMaterial })

  it('does not show the finish of the trim', () => {
    const treatmentFor = exactTreatments([PAINTED_TRIM])

    renderSection({ porch, store: activeStore(BASE), treatmentFor })

    expect(pressedParts()).toEqual(['Base'])
    expect(chosenSwatches()).toEqual([])
    expect(clearButton()).not.toBeInTheDocument()
  })

  it('shows its own finish and offers no way back to another one', () => {
    const treatmentFor = exactTreatments([
      PAINTED_TRIM,
      [BASE, solidTreatment(OWN_COLOR.color, 'matte')],
    ])

    renderSection({ porch, store: activeStore(BASE), treatmentFor })

    expect(chosenSwatches()).toEqual([OWN_COLOR.name])
    expect(clearButton()).not.toBeInTheDocument()
  })
})
