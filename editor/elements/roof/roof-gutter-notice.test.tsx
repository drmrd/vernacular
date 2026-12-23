import { describe, it, expect, afterEach } from 'vitest'
import { screen, cleanup, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { typeInto } from '../field-entry-test-support'
import {
  TERNE_GUTTER,
  gutterGroup,
  onEverySide,
  roofWithGutters,
} from './roof-gutter-inspector-test-support'
import { renderRoofInspector } from './roof-inspector-two-plane-test-support'

afterEach(cleanup)

const NARROWED =
  'The overhang is narrower than the gutter, so the gutter is narrowed to the overhang.'
const NO_OVERHANG = 'The eaves have no overhang, so the roof shows no gutter.'

/** The sample roof with a 200 mm gutter on every eave and the overhang given. */
const renderWithOverhang = (overhang: number) =>
  renderRoofInspector(roofWithGutters(onEverySide(TERNE_GUTTER), {}, { overhang }))

describe('Roof inspector gutter fit notice', () => {
  it.each([
    { label: 'an overhang narrower than the gutter', overhang: 100, shown: NARROWED },
    { label: 'no overhang', overhang: 0, shown: NO_OVERHANG },
  ])('says what $label does to the gutter until the gutter fits', async ({ overhang, shown }) => {
    renderWithOverhang(overhang)

    expect(within(gutterGroup()).getByText(shown)).toBeInTheDocument()
    for (const other of [NARROWED, NO_OVERHANG].filter((sentence) => sentence !== shown)) {
      expect(screen.queryByText(other)).not.toBeInTheDocument()
    }

    await typeInto('Overhang', '0.4')

    expect(screen.queryByText(NARROWED)).not.toBeInTheDocument()
    expect(screen.queryByText(NO_OVERHANG)).not.toBeInTheDocument()
  })

  it('goes away with the last gutter of a roof with no overhang', async () => {
    renderWithOverhang(0)
    expect(within(gutterGroup()).getByText(NO_OVERHANG)).toBeInTheDocument()

    await userEvent
      .setup()
      .click(screen.getByRole('checkbox', { name: 'Box gutters on all eaves' }))

    expect(screen.queryByText(NO_OVERHANG)).not.toBeInTheDocument()
  })
})
