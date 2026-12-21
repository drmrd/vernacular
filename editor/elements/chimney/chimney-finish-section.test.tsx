import { describe, it, expect, afterEach, vi } from 'vitest'
import { render, screen, cleanup } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import {
  assignSurfacePaint,
  solidTreatment,
  type Chimney,
  type SurfaceTreatment,
  type ProjectCommand,
} from '../../../core'
import { chosenSwatches, distinctSwatches, stack } from './chimney-inspector-test-support'
import { ChimneyFinishSection } from './chimney-finish-section'

afterEach(cleanup)

const [FIRST, SECOND] = distinctSwatches()

interface SectionOptions {
  chimney?: Chimney
  treatment?: SurfaceTreatment
  dispatch?: (command: ProjectCommand) => void
}

function renderSection({ chimney = stack(), treatment, dispatch = vi.fn() }: SectionOptions = {}) {
  render(<ChimneyFinishSection chimney={chimney} treatment={treatment} dispatch={dispatch} />)
}

describe('ChimneyFinishSection', () => {
  it('labels the section Finish and offers the palette colors as swatches', () => {
    renderSection()

    expect(screen.getByText('Finish')).toHaveClass('ds-section-label')
    expect(screen.getByRole('button', { name: FIRST.name })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: SECOND.name })).toBeInTheDocument()
  })

  it('assigns the chosen color to the surface of the stack with the matte finish', async () => {
    const user = userEvent.setup()
    const dispatch = vi.fn()

    renderSection({ chimney: { ...stack(), id: 'c7' }, dispatch })
    await user.click(screen.getByRole('button', { name: SECOND.name }))

    const expected = assignSurfacePaint({ kind: 'chimney', chimneyId: 'c7' }, SECOND.color, 'matte')
    const sent = dispatch.mock.calls[0]?.[0] as ProjectCommand
    expect(dispatch).toHaveBeenCalledTimes(1)
    expect(sent.type).toBe(expected.type)
    expect(sent.params).toEqual(expected.params)
  })

  it('keeps the finish of the stored treatment when another color is chosen', async () => {
    const user = userEvent.setup()
    const dispatch = vi.fn()

    renderSection({
      chimney: { ...stack(), id: 'c7' },
      treatment: solidTreatment(FIRST.color, 'satin'),
      dispatch,
    })
    await user.click(screen.getByRole('button', { name: SECOND.name }))

    const expected = assignSurfacePaint({ kind: 'chimney', chimneyId: 'c7' }, SECOND.color, 'satin')
    const sent = dispatch.mock.calls[0]?.[0] as ProjectCommand
    expect(dispatch).toHaveBeenCalledTimes(1)
    expect(sent.params).toEqual(expected.params)
  })

  it('shows the swatch of the treatment as chosen and no other', () => {
    renderSection({ treatment: solidTreatment(SECOND.color, 'matte') })

    expect(screen.getByRole('button', { name: SECOND.name })).toHaveAttribute(
      'aria-pressed',
      'true',
    )
    expect(screen.getByRole('button', { name: FIRST.name })).not.toHaveAttribute(
      'aria-pressed',
      'true',
    )
  })

  it('shows no swatch as chosen while the stack has no treatment', () => {
    renderSection()

    expect(screen.getByRole('button', { name: FIRST.name })).toBeInTheDocument()
    expect(chosenSwatches()).toEqual([])
  })

  it('offers no choice of what it applies to, no pattern, and no way to clear', () => {
    renderSection({ treatment: solidTreatment(FIRST.color, 'matte') })

    expect(screen.queryByRole('group', { name: 'Applies to' })).not.toBeInTheDocument()
    expect(screen.queryAllByRole('radio')).toEqual([])
    expect(screen.queryByRole('group', { name: 'Roofing' })).not.toBeInTheDocument()
    expect(screen.queryByRole('button', { name: /same as|clear/i })).not.toBeInTheDocument()
  })
})
