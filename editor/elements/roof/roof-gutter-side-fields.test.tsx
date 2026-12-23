import { describe, it, expect, afterEach } from 'vitest'
import { act, screen, cleanup, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import type { RoofGutter } from '../../../core'
import { typeInto } from '../field-entry-test-support'
import {
  TERNE_GUTTER,
  gutterGroup,
  roofWithGutters,
  storedGutters,
} from './roof-gutter-inspector-test-support'
import { renderRoofInspector } from './roof-inspector-two-plane-test-support'

afterEach(cleanup)

const OWN_GUTTER: RoofGutter = { kind: 'box', width: 175, depth: 90, liner: 'copper' }
const TWO_SIZES = { south: TERNE_GUTTER, north: OWN_GUTTER }
const WIDTH_RULE = 'Gutter width must be above 0 and at most 600 mm'
const DEPTH_RULE = 'Gutter depth must be above 0 and below the 200 mm depth of the eave'
const SOUTH_LINER = /^South side (gutter )?liner$/
const NORTH_LINER = /^North side (gutter )?liner$/

/** "By side" opens by itself because the two gutters differ. */
const renderTwoSizes = () => renderRoofInspector(roofWithGutters(TWO_SIZES))

const field = (label: string | RegExp) => within(gutterGroup()).getByLabelText(label)

describe('Roof inspector fields of one side', () => {
  it('show the own width, depth, and liner of each side with a gutter', () => {
    renderTwoSizes()

    expect(field('South side gutter width')).toHaveValue('0.2')
    expect(field('South side gutter depth')).toHaveValue('0.125')
    expect(field(SOUTH_LINER)).toHaveDisplayValue('Terne (tin)')
    expect(field('North side gutter width')).toHaveValue('0.175')
    expect(field('North side gutter depth')).toHaveValue('0.09')
    expect(field(NORTH_LINER)).toHaveDisplayValue('Copper')
  })

  it('are there for the sides with a gutter only', () => {
    renderTwoSizes()

    expect(field('North side gutter width')).toBeInTheDocument()
    expect(screen.queryAllByLabelText(/^(East|West) side .*(width|depth|liner)$/)).toEqual([])
  })

  it.each([
    { label: 'North side gutter width', text: '0.25', change: { width: 250 } },
    { label: 'North side gutter depth', text: '0.15', change: { depth: 150 } },
  ])('set $label on that edge alone, in one undo step', async ({ label, text, change }) => {
    const { session } = renderTwoSizes()

    await typeInto(label, text)

    expect(storedGutters(session.getProject())).toStrictEqual({
      south: TERNE_GUTTER,
      north: { ...OWN_GUTTER, ...change },
    })
    expect(screen.getByLabelText(label)).toHaveValue(text)
    act(() => session.undo())
    expect(storedGutters(session.getProject())).toStrictEqual(TWO_SIZES)
    expect(session.canUndo()).toBe(false)
  })

  it('set the liner on that edge alone, in one undo step', async () => {
    const { session } = renderTwoSizes()

    await userEvent.setup().selectOptions(field(NORTH_LINER), 'Lead')

    expect(storedGutters(session.getProject())).toStrictEqual({
      south: TERNE_GUTTER,
      north: { ...OWN_GUTTER, liner: 'lead' },
    })
    act(() => session.undo())
    expect(storedGutters(session.getProject())).toStrictEqual(TWO_SIZES)
    expect(session.canUndo()).toBe(false)
  })

  it.each([
    { label: 'North side gutter width', text: '0.61', sentence: WIDTH_RULE },
    { label: 'North side gutter depth', text: '0.2', sentence: DEPTH_RULE },
  ])(
    'keep $text in $label, mark it invalid, and say why, and leave the roof as it was',
    async ({ label, text, sentence }) => {
      const { session } = renderTwoSizes()

      await typeInto(label, text)

      expect(screen.getByLabelText(label)).toHaveValue(text)
      expect(screen.getByLabelText(label)).toHaveAttribute('aria-invalid', 'true')
      expect(screen.getByText(sentence)).toBeInTheDocument()
      expect(storedGutters(session.getProject())).toStrictEqual(TWO_SIZES)
      expect(session.canUndo()).toBe(false)
    },
  )

  it('go when the side is unchecked, and leave the shared fields under their own labels', async () => {
    renderRoofInspector(roofWithGutters({ south: TERNE_GUTTER, north: TERNE_GUTTER }))
    expect(field('North side gutter width')).toBeInTheDocument()

    await userEvent.setup().click(within(gutterGroup()).getByLabelText('North side'))

    expect(screen.queryByLabelText('North side gutter width')).not.toBeInTheDocument()
    expect(field('South side gutter width')).toHaveValue('0.2')
    expect(field('Gutter width')).toHaveValue('0.2')
    expect(field('Gutter depth')).toHaveValue('0.125')
    expect(field('Liner')).toHaveDisplayValue('Terne (tin)')
  })
})
