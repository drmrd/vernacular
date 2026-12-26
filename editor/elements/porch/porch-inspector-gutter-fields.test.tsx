import { afterEach, describe, expect, it } from 'vitest'
import { act, cleanup, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import type { RoofGutter } from '../../../core'
import {
  PORCH_GUTTER,
  withPorchGutters,
} from '../../../core/porch/porch-gutter-samples-test-support'
import { samplePorch } from '../../../core/porch/porch-samples-test-support'
import { typeInto } from '../field-entry-test-support'
import {
  gutterGroup,
  onEveryOpenSide,
  pressAllEaves,
  storedGutters,
} from './porch-gutter-inspector-test-support'
import { renderPorch } from './porch-inspector-test-support'
import { mansardPorch } from './porch-mansard-test-support'
import { renderPorchRefusingEveryChange } from './porch-roof-controls-test-support'

afterEach(cleanup)

const WIDTH = 'Gutter width'
const DEPTH = 'Gutter depth'
const LINER = 'Liner'
const DIFFER = 'The gutters differ by side. Edit each one under "By side".'
const NARROWED =
  'The overhang is narrower than the gutter, so the gutter is narrowed to the overhang.'
const NO_OVERHANG = 'The eaves have no overhang, so the roof shows no gutter.'
const WIDTH_RULE = 'Gutter width must be above 0 and at most 600 mm'
const REFUSAL = 'A roof needs at least one eave edge'

const porchWith = (gutters: Record<string, RoofGutter>) => withPorchGutters(samplePorch(), gutters)

function expectNoSharedField(): void {
  for (const label of [WIDTH, DEPTH, LINER]) {
    expect(within(gutterGroup()).queryByLabelText(label)).not.toBeInTheDocument()
  }
}

describe('the shared gutter fields of the porch inspector', () => {
  it.each([
    { label: 'every eave side', gutters: onEveryOpenSide(PORCH_GUTTER) },
    { label: 'one eave side', gutters: { east: PORCH_GUTTER } },
  ])('show the width, depth, and liner of the gutter on $label', ({ gutters }) => {
    renderPorch(porchWith(gutters))

    const group = within(gutterGroup())
    expect(group.getByLabelText(WIDTH)).toHaveValue('0.15')
    expect(group.getByLabelText(DEPTH)).toHaveValue('0.1')
    expect(group.getByLabelText(LINER)).toHaveDisplayValue('Terne (tin)')
  })

  it('are not there while no eave has a gutter', () => {
    renderPorch(samplePorch())

    expectNoSharedField()
    expect(screen.queryByText(DIFFER)).not.toBeInTheDocument()
  })

  it('change the liner of every guttered side, and of no other, in one undo step', async () => {
    const gutters = { south: PORCH_GUTTER, east: PORCH_GUTTER }
    const relined: RoofGutter = { ...PORCH_GUTTER, liner: 'copper' }
    const { session } = renderPorch(porchWith(gutters))

    const liner = within(gutterGroup()).getByRole('combobox', { name: LINER })
    await userEvent.setup().selectOptions(liner, 'Copper')

    expect(storedGutters(session)).toStrictEqual({ south: relined, east: relined })
    act(() => session.undo())
    expect(storedGutters(session)).toStrictEqual(gutters)
    expect(session.canUndo()).toBe(false)
  })

  it.each([
    { label: 'width', other: { width: 200 } },
    { label: 'depth', other: { depth: 125 } },
    { label: 'liner', other: { liner: 'copper' as const } },
  ])('give way to the hint about "By side" when two gutters differ in $label', ({ other }) => {
    renderPorch(porchWith({ south: PORCH_GUTTER, east: { ...PORCH_GUTTER, ...other } }))

    expect(within(gutterGroup()).getByText(DIFFER)).toBeInTheDocument()
    expectNoSharedField()
  })
})

describe('the gutter fit notice of the porch inspector', () => {
  const noOverhang = samplePorch({ roof: { pitch: 0.25, overhang: 0 } })

  it.each([
    { label: 'an overhang narrower than the gutter', porch: mansardPorch(), shown: NARROWED },
    { label: 'no overhang', porch: noOverhang, shown: NO_OVERHANG },
  ])('says what $label does to the gutter', ({ porch, shown }) => {
    renderPorch(withPorchGutters(porch, { south: PORCH_GUTTER }))

    expect(within(gutterGroup()).getByRole('status')).toHaveTextContent(shown)
  })

  it('says nothing while the gutter fits the overhang', () => {
    renderPorch(porchWith({ south: PORCH_GUTTER }))

    expect(gutterGroup()).toBeInTheDocument()
    expect(screen.queryByText(NARROWED)).not.toBeInTheDocument()
    expect(screen.queryByText(NO_OVERHANG)).not.toBeInTheDocument()
  })
})

describe('refused gutter edits in the porch inspector', () => {
  it('show the refusal of a press on the box for all eaves in the porch notice', async () => {
    renderPorchRefusingEveryChange(samplePorch(), REFUSAL)

    await pressAllEaves()

    expect(screen.getByRole('alert')).toHaveTextContent(REFUSAL)
  })

  it('keep a width of 700 mm in the field, say why, and store nothing', async () => {
    const gutters = onEveryOpenSide(PORCH_GUTTER)
    const { session } = renderPorch(porchWith(gutters))

    await typeInto(WIDTH, '0.7')

    expect(screen.getByLabelText(WIDTH)).toHaveValue('0.7')
    expect(screen.getByLabelText(WIDTH)).toHaveAttribute('aria-invalid', 'true')
    expect(screen.getByText(WIDTH_RULE)).toBeInTheDocument()
    expect(storedGutters(session)).toStrictEqual(gutters)
    expect(session.canUndo()).toBe(false)
  })
})
