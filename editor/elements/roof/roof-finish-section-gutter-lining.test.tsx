import { describe, it, expect, afterEach } from 'vitest'
import { screen, cleanup, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { createSurfaceSelectionStore } from '../../../bridge'
import type { Roof, SurfaceRef } from '../../../core'
import {
  HOUSE_GUTTER,
  gutteredHipRoof,
  hipRoofWithGutters,
} from '../../../core/roof/roof-gutter-samples-test-support'
import { mansardDeckRoof } from '../../../core/roof/two-plane-roof-samples-test-support'
import {
  appliesTo,
  optionLabels,
  pressedOptions,
  renderSection,
} from './roof-finish-section-two-plane-test-support'
import { roofWithGutters, withGutters } from './roof-gutter-inspector-test-support'

afterEach(cleanup)

const LINING = 'Gutter lining'
const PLANES = ['Plane 1', 'Plane 2', 'Plane 3', 'Plane 4']
const liningOf = (roofId: string): SurfaceRef => ({ kind: 'roof-gutter', roofId })

function storeWith(surface: SurfaceRef) {
  const store = createSurfaceSelectionStore()
  store.select(surface)
  return store
}

function deckedRoofWithOneGutter(): Roof {
  const roof = mansardDeckRoof()
  return withGutters(roof, { [roof.outline[0]!.id]: HOUSE_GUTTER })
}

describe('RoofFinishSection "Gutter lining" option', () => {
  it.each([
    { label: 'every eave', roof: gutteredHipRoof() },
    { label: 'one eave', roof: hipRoofWithGutters({ south: HOUSE_GUTTER }) },
  ])('comes after the planes of a roof with a gutter on $label', ({ roof }) => {
    renderSection(roof)

    expect(optionLabels()).toEqual(['Whole roof', ...PLANES, LINING])
  })

  it('comes after the deck of a roof that has one', () => {
    renderSection(deckedRoofWithOneGutter())

    expect(optionLabels().slice(-2)).toEqual(['Deck', LINING])
  })

  it('leaves the list when the roof loses its last gutter', () => {
    const { unmount } = renderSection(gutteredHipRoof())
    expect(optionLabels()).toContain(LINING)
    unmount()

    renderSection(hipRoofWithGutters({}))

    expect(optionLabels()).toEqual(['Whole roof', ...PLANES])
  })

  it('is not there when only a gable still stores a gutter', () => {
    const roof = roofWithGutters({ west: HOUSE_GUTTER }, { west: 'gable' })

    renderSection(roof)

    expect(optionLabels()).not.toContain(LINING)
  })

  it('makes the gutter lining of the roof the active surface when chosen', async () => {
    const store = createSurfaceSelectionStore()
    const roof = gutteredHipRoof()
    renderSection(roof, { store })

    await userEvent.setup().click(within(appliesTo()).getByRole('button', { name: LINING }))

    expect(store.getActiveSurface()).toEqual(liningOf(roof.id))
    expect(pressedOptions()).toEqual([LINING])
  })

  it('is the one option shown as chosen while the lining is the active surface', () => {
    const roof = gutteredHipRoof()

    renderSection(roof, { store: storeWith(liningOf(roof.id)) })

    expect(pressedOptions()).toEqual([LINING])
  })

  it('is not chosen for the active lining of another roof', () => {
    renderSection(gutteredHipRoof(), { store: storeWith(liningOf('another-roof')) })

    expect(screen.getByRole('button', { name: LINING })).toHaveAttribute('aria-pressed', 'false')
    expect(pressedOptions()).toEqual(['Whole roof'])
  })

  it('gives way to the whole roof when the active lining has lost its gutters', () => {
    const roof = gutteredHipRoof()
    const store = storeWith(liningOf(roof.id))
    const { unmount } = renderSection(roof, { store })
    expect(pressedOptions()).toEqual([LINING])
    unmount()

    renderSection({ ...hipRoofWithGutters({}), id: roof.id }, { store })

    expect(pressedOptions()).toEqual(['Whole roof'])
  })
})
