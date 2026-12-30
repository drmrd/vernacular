import { describe, it, expect, afterEach, vi } from 'vitest'
import { screen, within, cleanup } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { RESIZE_OPENING, parseLength, type ProjectCommand } from '../../core'
import {
  HEIGHT_MM,
  SILL_HEIGHT_MM,
  WIDTH_MM,
  buildOpeningOfType,
  buildOpeningOfWidth,
  renderInspector,
} from './opening-inspector-test-support'

// A width with a 1/4" remainder, so a chip that sets the fraction to 1/2" is
// distinguishable from a chip that merely adds 1/2" to whatever is already there.
const WIDTH_WITH_QUARTER_INCH_REMAINDER_MM = parseLength(`30 1/4"`)
const EXPECTED_WIDTH_WITH_HALF_INCH_REMAINDER_MM = parseLength(`30 1/2"`)

// A width with no fractional remainder at all, so no chip should read as active.
const WIDTH_WITH_NO_FRACTIONAL_REMAINDER_MM = parseLength(`30"`)

function expectDispatchedDimensions(
  dispatch: ReturnType<typeof vi.fn>,
  calls: number,
  dimensions: { width: number; height: number; sillHeight: number },
) {
  expect(dispatch).toHaveBeenCalledTimes(calls)
  const command = dispatch.mock.calls[calls - 1]?.[0] as ProjectCommand<typeof RESIZE_OPENING>
  expect(command).toMatchObject({ type: RESIZE_OPENING, params: { dimensions } })
}

function expectDispatchedWidth(dispatch: ReturnType<typeof vi.fn>, calls: number, width: number) {
  expectDispatchedDimensions(dispatch, calls, {
    width,
    height: HEIGHT_MM,
    sillHeight: SILL_HEIGHT_MM,
  })
}

async function pressChip(dimensionLabel: string, fraction: string) {
  const chips = screen.getByRole('list', { name: `Fraction chips for ${dimensionLabel}` })
  await userEvent.click(
    within(chips).getByRole('button', { name: `Set fraction to ${fraction} inch` }),
  )
}

afterEach(cleanup)

describe('OpeningInspector fraction chips', () => {
  it('sets the fractional part of the dimension on each press, instead of adding to the current value', async () => {
    const dispatch = vi.fn()
    const user = userEvent.setup()
    renderInspector(dispatch, 'imperial', {
      opening: buildOpeningOfWidth(WIDTH_WITH_QUARTER_INCH_REMAINDER_MM),
    })

    const widthChips = screen.getByRole('list', { name: /fraction chips for width/i })
    const halfInchChip = within(widthChips).getByRole('button', { name: /1\/2/i })

    // A first press sets the fraction to 1/2", it does not add 1/2" to 1/4". A
    // second press of the same chip is idempotent: it does not add a second 1/2".
    await user.click(halfInchChip)
    expectDispatchedWidth(dispatch, 1, EXPECTED_WIDTH_WITH_HALF_INCH_REMAINDER_MM)
    await user.click(halfInchChip)
    expectDispatchedWidth(dispatch, 2, EXPECTED_WIDTH_WITH_HALF_INCH_REMAINDER_MM)

    // The chip's name should describe what it now does: set the fraction, not add to it.
    expect(halfInchChip).toHaveAccessibleName(/set fraction to 1\/2 inch/i)
  })

  it('marks the fraction chip matching the current value as pressed', () => {
    renderInspector(vi.fn(), 'imperial', {
      opening: buildOpeningOfWidth(EXPECTED_WIDTH_WITH_HALF_INCH_REMAINDER_MM),
    })

    // The width already carries a 1/2" remainder, so its chip reads as pressed and no
    // other chip does, even though nothing has been clicked in this render.
    const widthChips = screen.getByRole('list', { name: /fraction chips for width/i })
    const halfInchChip = within(widthChips).getByRole('button', { name: /1\/2/i })
    const quarterInchChip = within(widthChips).getByRole('button', { name: /1\/4/i })
    expect(halfInchChip).toHaveAttribute('aria-pressed', 'true')
    expect(quarterInchChip).toHaveAttribute('aria-pressed', 'false')
  })

  it('marks no fraction chip as pressed when the width has no fractional remainder', () => {
    renderInspector(vi.fn(), 'imperial', {
      opening: buildOpeningOfWidth(WIDTH_WITH_NO_FRACTIONAL_REMAINDER_MM),
    })

    // A whole-inch width carries no fractional remainder, so every chip reads unpressed.
    const widthChips = screen.getByRole('list', { name: /fraction chips for width/i })
    within(widthChips)
      .getAllByRole('button')
      .forEach((chip) => expect(chip).toHaveAttribute('aria-pressed', 'false'))
  })
})

// A chip rounds a length to the nearest 1/16" first, so 711 mm (27.992") counts as 28".
describe('the inches that a fraction chip keeps', () => {
  it.each([
    { from: '711 mm (rounds to 28")', width: 711, chip: '1/2', to: '28 1/2"', mm: 723.9 },
    { from: '2.333 ft', width: parseLength('2.333 ft'), chip: '1/2', to: '28 1/2"', mm: 723.9 },
    { from: '1.333 ft', width: parseLength('1.333 ft'), chip: '1/4', to: '16 1/4"', mm: 412.75 },
    { from: '3.333 ft', width: parseLength('3.333 ft'), chip: '1/4', to: '40 1/4"', mm: 1022.35 },
    { from: '30 1/4"', width: parseLength('30.25 in'), chip: '1/2', to: '30 1/2"', mm: 774.7 },
    { from: 'exactly 28"', width: parseLength('28 in'), chip: '1/2', to: '28 1/2"', mm: 723.9 },
    { from: '27 15/16"', width: parseLength('27.9375 in'), chip: '1/2', to: '27 1/2"', mm: 698.5 },
  ])('makes a width of $from into $to with the $chip chip', async ({ width, chip, mm }) => {
    const dispatch = vi.fn()
    renderInspector(dispatch, 'imperial', { opening: buildOpeningOfWidth(width) })

    await pressChip('Width', chip)

    expectDispatchedWidth(dispatch, 1, mm)
  })

  it('keeps the whole inches that the height rounds to', async () => {
    const dispatch = vi.fn()
    const opening = { ...buildOpeningOfType('single-swing-door'), height: parseLength('6.666 ft') }
    renderInspector(dispatch, 'imperial', { opening })

    await pressChip('Height', '1/2')

    expectDispatchedDimensions(dispatch, 1, {
      width: WIDTH_MM,
      height: 2044.7,
      sillHeight: SILL_HEIGHT_MM,
    })
  })

  it('keeps the whole inches that the sill height rounds to', async () => {
    const dispatch = vi.fn()
    const opening = buildOpeningOfType('double-hung-window', 914)
    renderInspector(dispatch, 'imperial', { opening })

    await pressChip('Sill height', '1/2')

    expectDispatchedDimensions(dispatch, 1, {
      width: WIDTH_MM,
      height: HEIGHT_MM,
      sillHeight: 927.1,
    })
  })
})

describe('the pressed fraction chip of a length rounded to the nearest 1/16"', () => {
  function widthChips(width: number) {
    renderInspector(vi.fn(), 'imperial', { opening: buildOpeningOfWidth(width) })
    return within(screen.getByRole('list', { name: 'Fraction chips for Width' }))
  }

  it('is none for a width of 711 mm, which rounds to whole inches', () => {
    widthChips(711)
      .getAllByRole('button')
      .forEach((chip) => expect(chip).toHaveAttribute('aria-pressed', 'false'))
  })

  it.each([723.9, 723.8])('is 1/2 for a width of %s mm, which rounds to 28 1/2"', (width) => {
    const halfInch = widthChips(width).getByRole('button', { name: 'Set fraction to 1/2 inch' })

    expect(halfInch).toHaveAttribute('aria-pressed', 'true')
  })

  it('is 1/16 for a width of 30 1/16"', () => {
    const sixteenth = widthChips(parseLength('30.0625 in')).getByRole('button', {
      name: 'Set fraction to 1/16 inch',
    })

    expect(sixteenth).toHaveAttribute('aria-pressed', 'true')
  })

  it('is none for a width of 30 3/16", which has no chip', () => {
    widthChips(parseLength('30.1875 in'))
      .getAllByRole('button')
      .forEach((chip) => expect(chip).toHaveAttribute('aria-pressed', 'false'))
  })
})
