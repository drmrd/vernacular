import { afterEach, describe, expect, it, vi } from 'vitest'
import { cleanup, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import {
  assignSurfaceTreatment,
  builtinFloorPatterns,
  builtinRoofingPatterns,
  solidTreatment,
  treatmentForPattern,
  type SurfaceRef,
} from '../../../core'
import {
  PORCH_GUTTER,
  withPorchGutters,
} from '../../../core/porch/porch-gutter-samples-test-support'
import { samplePorch } from '../../../core/porch/porch-samples-test-support'
import { expectInOrder } from '../../plan/document-order-test-support'
import { distinctSwatches } from '../chimney/chimney-inspector-test-support'
import { exactTreatments } from '../roof/roof-finish-section-two-plane-test-support'
import {
  activeStore,
  expectOneCommand,
  partButton,
  partLabels,
  renderSection,
  swatch,
} from './porch-finish-section-test-support'

afterEach(cleanup)

const [CHOSEN, OTHER] = distinctSwatches()
const PORCH_ID = samplePorch().id
const DECK: SurfaceRef = { kind: 'porch-floor', porchId: PORCH_ID }
const SOUTH_PLANE: SurfaceRef = { kind: 'porch-roof', porchId: PORCH_ID, edgeId: 'south' }
const WHOLE_ROOF: SurfaceRef = { kind: 'porch-roof', porchId: PORCH_ID }
const DECK_PATTERN = treatmentForPattern(Object.values(builtinFloorPatterns.entries)[0]!)
const ROOFING = treatmentForPattern(Object.values(builtinRoofingPatterns.entries)[0]!)

const group = (name: string) => screen.getByRole('group', { name })

/** The names of the lists of patterns on screen. A part with no finish shows no sheen list. */
const legendsOfPatterns = () =>
  screen
    .queryAllByRole('group')
    .map(
      (element) =>
        element.getAttribute('aria-label') ?? element.querySelector('legend')?.textContent,
    )
    .filter((name) => name !== 'Applies to' && name !== 'Roof plane')

describe('the pickers in the Finish section of a porch', () => {
  it('are pattern, color, and sheen in the order of the other Finish sections', () => {
    const solid = solidTreatment(CHOSEN.color, 'matte')
    renderSection({ treatmentFor: exactTreatments([[DECK, solid]]) })

    expectInOrder([
      group('Applies to'),
      group('Deck pattern'),
      screen.getByLabelText('Search colors'),
      group('Finish'),
    ])
  })

  it('list patterns for the deck and the roof and only colors for every other part', async () => {
    const user = userEvent.setup()
    renderSection({ porch: withPorchGutters(samplePorch(), { south: PORCH_GUTTER }) })
    const legends: Record<string, unknown> = {}

    for (const part of partLabels() as string[]) {
      await user.click(partButton(part))
      expect(screen.getByLabelText('Search colors')).toBeInTheDocument()
      legends[part] = legendsOfPatterns()
    }

    const { Deck, Roof, ...others } = legends
    expect(Deck).toEqual(['Deck pattern'])
    expect(Roof).toEqual(['Roofing'])
    expect(Object.keys(others)).toEqual([
      'Base',
      'Steps',
      'Columns',
      'Piers',
      'Railing',
      'Trim',
      'Ceiling',
      'Gutter lining',
    ])
    expect(Object.values(others).flat()).toEqual([])
  })

  it('keep the pattern of the deck when a color is chosen', async () => {
    const dispatch = vi.fn()
    renderSection({ dispatch, treatmentFor: exactTreatments([[DECK, DECK_PATTERN]]) })

    await userEvent.setup().click(swatch(CHOSEN))

    if (DECK_PATTERN.kind !== 'pattern') throw new Error('a deck pattern was expected')
    const colors = [CHOSEN.color, ...DECK_PATTERN.colors.slice(1)]
    expectOneCommand(dispatch, assignSurfaceTreatment(DECK, { ...DECK_PATTERN, colors }))
  })

  it('give a roof plane the roofing of the whole roof in the color chosen for the plane', async () => {
    const dispatch = vi.fn()
    const treatmentFor = exactTreatments([[WHOLE_ROOF, ROOFING]])
    renderSection({ store: activeStore(SOUTH_PLANE), dispatch, treatmentFor })

    await userEvent.setup().click(swatch(OTHER))

    if (ROOFING.kind !== 'pattern') throw new Error('a roofing pattern was expected')
    const colors = [OTHER.color, ...ROOFING.colors.slice(1)]
    expectOneCommand(dispatch, assignSurfaceTreatment(SOUTH_PLANE, { ...ROOFING, colors }))
  })
})
