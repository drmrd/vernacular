import { afterEach, describe, expect, it } from 'vitest'
import { act, cleanup, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import type { RoofGutter } from '../../../core'
import {
  PORCH_GUTTER,
  withPorchGutters,
  withStoredValues,
} from '../../../core/porch/porch-gutter-samples-test-support'
import { entryBayPorch } from '../../../core/porch/porch-inside-corner-samples-test-support'
import { samplePorch } from '../../../core/porch/porch-samples-test-support'
import { typeInto } from '../field-entry-test-support'
import {
  gutterGroup,
  onEveryOpenSide,
  renderPorchOfPeriod,
  storedGutters,
  VICTORIAN,
} from './porch-gutter-inspector-test-support'
import { PORCH_REF, renderPorch } from './porch-inspector-test-support'
import { renderPorchRefusingEveryChange } from './porch-roof-controls-test-support'

afterEach(cleanup)

const HALF_TURN_RADIANS = Math.PI
const OWN_GUTTER: RoofGutter = { kind: 'box', width: 175, depth: 90, liner: 'copper' }
const TWO_SIZES = { south: PORCH_GUTTER, east: OWN_GUTTER }
const REFUSAL = 'A roof needs at least one eave edge'

const porchWith = (gutters: Record<string, RoofGutter>) => withPorchGutters(samplePorch(), gutters)

const summary = (): HTMLElement =>
  within(gutterGroup()).getByText('By side', { selector: 'summary' })

const bySide = (): HTMLDetailsElement => summary().closest('details')!

const sideBox = (name: string): HTMLElement => within(bySide()).getByRole('checkbox', { name })

const sideBoxes = (): HTMLElement[] => within(bySide()).getAllByRole('checkbox')

async function pressSide(name: string): Promise<void> {
  const user = userEvent.setup()
  if (!bySide().open) await user.click(summary())
  await user.click(sideBox(name))
}

const field = (label: string) => within(gutterGroup()).getByLabelText(label)

describe('Porch inspector gutters "By side"', () => {
  it.each([
    { label: 'the porch has no gutter', gutters: {} },
    { label: 'every eave side has the same gutter', gutters: onEveryOpenSide(PORCH_GUTTER) },
    { label: 'one eave side has a gutter', gutters: { east: PORCH_GUTTER } },
  ])('is closed while $label', ({ gutters }) => {
    renderPorch(porchWith(gutters))

    expect(bySide()).not.toHaveAttribute('open')
  })

  it('is open while the gutters differ', () => {
    renderPorch(porchWith(TWO_SIZES))

    expect(bySide()).toHaveAttribute('open')
  })

  it.each([
    {
      label: 'open side, and none for the attached side',
      porch: samplePorch(),
      names: ['South edge', 'East edge', 'West edge'],
    },
    {
      label: 'eave side, and none for a gable side',
      porch: withStoredValues(samplePorch(), ['east'], { roofEdge: 'gable' }),
      names: ['South edge', 'West edge'],
    },
  ])('lists one checkbox for each $label', ({ porch, names }) => {
    renderPorch(porch)

    expect(sideBoxes()).toHaveLength(names.length)
    names.forEach((name, index) => expect(sideBoxes()[index]).toHaveAccessibleName(name))
  })

  it('lists two edges under one slope as one row, and numbers sides that face one way', () => {
    renderPorch(entryBayPorch({ id: PORCH_REF.id }))

    const names = [
      'South edge 1',
      'West edge 1',
      'South edge 2',
      'East edge 1',
      'East edge 2',
      'West edge 2',
    ]
    expect(sideBoxes()).toHaveLength(names.length)
    names.forEach((name, index) => expect(sideBoxes()[index]).toHaveAccessibleName(name))
  })

  it('names each row by the compass side it faces, turned by the north bearing', () => {
    renderPorch(porchWith({ south: PORCH_GUTTER }), { northBearing: HALF_TURN_RADIANS })

    expect(sideBox('North edge')).toBeChecked()
    expect(sideBox('West edge')).not.toBeChecked()
    expect(sideBox('East edge')).not.toBeChecked()
  })
})

describe('Porch inspector "By side" checkboxes', () => {
  it.each([
    {
      label: 'the gutter that the other sides share',
      gutters: { south: OWN_GUTTER, east: OWN_GUTTER },
      added: OWN_GUTTER,
    },
    {
      label: 'the gutter of the period when the others differ',
      gutters: TWO_SIZES,
      added: VICTORIAN,
    },
    { label: 'the gutter of the period when there is no other', gutters: {}, added: VICTORIAN },
  ])('give the one checked side $label, in one undo step', async ({ gutters, added }) => {
    const { session } = renderPorchOfPeriod(porchWith(gutters), 'victorian')

    await pressSide('West edge')

    expect(storedGutters(session)).toStrictEqual({ ...gutters, west: added })
    expect(sideBox('West edge')).toBeChecked()
    act(() => session.undo())
    expect(storedGutters(session)).toStrictEqual(gutters)
    expect(session.canUndo()).toBe(false)
  })

  it('give both edges of a shared side the gutter of its one row', async () => {
    const porch = entryBayPorch({ id: PORCH_REF.id })
    const { session } = renderPorchOfPeriod(porch, 'victorian')

    await pressSide('South edge 1')

    expect(storedGutters(session)).toStrictEqual(
      Object.fromEntries(['front-west', 'front-east'].map((id) => [id, VICTORIAN])),
    )
  })

  it('take the gutter off the one unchecked side, in one undo step', async () => {
    const { session } = renderPorch(porchWith(onEveryOpenSide(OWN_GUTTER)))

    await pressSide('East edge')

    expect(storedGutters(session)).toStrictEqual({ south: OWN_GUTTER, west: OWN_GUTTER })
    expect(sideBox('East edge')).not.toBeChecked()
    act(() => session.undo())
    expect(storedGutters(session)).toStrictEqual(onEveryOpenSide(OWN_GUTTER))
    expect(session.canUndo()).toBe(false)
  })

  it('show the refusal of a press in the porch notice', async () => {
    renderPorchRefusingEveryChange(samplePorch(), REFUSAL)

    await pressSide('South edge')

    expect(screen.getByRole('alert')).toHaveTextContent(REFUSAL)
  })
})

describe('Porch inspector "By side" fields of one side', () => {
  it('show the own width, depth, and liner of each side with a gutter, and of no other', () => {
    renderPorch(porchWith(TWO_SIZES))

    expect(field('South edge gutter width')).toHaveValue('0.15')
    expect(field('South edge gutter depth')).toHaveValue('0.1')
    expect(field('South edge liner')).toHaveDisplayValue('Terne (tin)')
    expect(field('East edge gutter width')).toHaveValue('0.175')
    expect(field('East edge gutter depth')).toHaveValue('0.09')
    expect(field('East edge liner')).toHaveDisplayValue('Copper')
    expect(screen.queryAllByLabelText(/^West edge .*(width|depth|liner)$/)).toEqual([])
  })

  it('set a typed depth on that side alone, in one undo step', async () => {
    const { session } = renderPorch(porchWith(TWO_SIZES))

    await typeInto('East edge gutter depth', '0.12')

    expect(storedGutters(session)).toStrictEqual({
      south: PORCH_GUTTER,
      east: { ...OWN_GUTTER, depth: 120 },
    })
    act(() => session.undo())
    expect(storedGutters(session)).toStrictEqual(TWO_SIZES)
    expect(session.canUndo()).toBe(false)
  })
})
