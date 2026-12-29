import { afterEach, describe, expect, it } from 'vitest'
import { cleanup, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import type { Porch } from '../../../core'
import {
  PORCH_GUTTER,
  withPorchGutters,
} from '../../../core/porch/porch-gutter-samples-test-support'
import {
  porchWithFlightsOnTwoSides,
  samplePorch,
} from '../../../core/porch/porch-samples-test-support'
import { distinctSwatches } from '../chimney/chimney-inspector-test-support'
import {
  clearButton,
  flightButton,
  partButton,
  planeButton,
  swatch,
} from './porch-finish-section-test-support'
import { renderPorch } from './porch-inspector-test-support'

afterEach(cleanup)

const [CHOSEN] = distinctSwatches()

interface TakeOffCase {
  takeOff: string
  porch: Porch
  part: string
  /** The option of the second list, for a part that has one. */
  piece?: { button: (name: string) => HTMLElement; name: string }
  surface: string
}

const CASES: TakeOffCase[] = [
  {
    takeOff: 'Same as the steps',
    porch: porchWithFlightsOnTwoSides(),
    part: 'Steps',
    piece: { button: flightButton, name: 'East steps' },
    surface: '"East steps" in "Flight"',
  },
  {
    takeOff: 'Same as the roof',
    porch: samplePorch(),
    part: 'Roof',
    piece: { button: planeButton, name: 'East plane' },
    surface: '"East plane" in "Roof plane"',
  },
  {
    takeOff: 'Same as the liner',
    porch: withPorchGutters(samplePorch(), { south: PORCH_GUTTER }),
    part: 'Gutter lining',
    surface: '"Gutter lining" in "Applies to"',
  },
  {
    takeOff: 'Same as the trim',
    porch: samplePorch(),
    part: 'Base',
    surface: '"Base" in "Applies to"',
  },
]

describe('the focus when a porch part gives its finish up by keyboard', () => {
  it.each(CASES)('moves to $surface after $takeOff', async ({ takeOff, porch, part, piece }) => {
    const user = userEvent.setup()
    const { session } = renderPorch(porch)
    const namesTheSurface = () => (piece ? piece.button(piece.name) : partButton(part))
    await user.click(partButton(part))
    await user.click(namesTheSurface())
    await user.click(swatch(CHOSEN))

    screen.getByRole('button', { name: takeOff }).focus()
    await user.keyboard('{Enter}')

    expect(clearButton()).not.toBeInTheDocument()
    expect(session.getProject().paint).toBeUndefined()
    expect(namesTheSurface()).toHaveAttribute('aria-pressed', 'true')
    expect(namesTheSurface()).toHaveFocus()
  })
})
